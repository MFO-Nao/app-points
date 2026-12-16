import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { MAX_POINTS_PER_GIFT, MISSION_DURATIONS_MINUTES } from "@/config/game";
import { isGiftPoints, isReason, normalizeReason } from "@/domain/gift";
import { EVENT_COLUMNS, eventRowSchema, type PointEvent } from "./pointsRepository";
import { fail, ok, parse, request, type DataFailure, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/**
 * Missions the parents give the children of their family, kept in Supabase. The database sets the
 * family, the parent and the times: a mission ends `durationMinutes` after it was launched.
 */

/** What a parent asks a child: what to do, how many points it is worth, and how long it lasts. */
export type NewMission = { title: string; points: number; durationMinutes: number };

/**
 * A mission as saved. The times are ISO dates set by the database. `done` while points rewarded it:
 * undoing them makes it running again, or over if its time has passed.
 */
export type Mission = NewMission & {
  id: string;
  childId: string;
  createdAt: string;
  endsAt: string;
  done: boolean;
};

/** Launching can also be refused by the database: the child has too many missions running. */
export type LaunchFailure = DataFailure | "too-many";

/**
 * Completing can also be refused by the database: the mission was already done, its time is over,
 * or it was withdrawn.
 */
export type CompleteFailure = DataFailure | "done" | "expired" | "gone";

const LAUNCH_RAISED = { too_many_missions: "too-many" } as const;
const COMPLETE_RAISED = {
  mission_done: "done",
  mission_expired: "expired",
  mission_gone: "gone",
} as const;

/**
 * Relaunching can also be refused by the database: the mission was done or withdrawn, the other
 * phone relaunched it first, or the child has too many missions running.
 */
export type RelaunchFailure = DataFailure | "done" | "gone" | "running" | "too-many";

const RELAUNCH_RAISED = {
  mission_done: "done",
  mission_gone: "gone",
  mission_running: "running",
  too_many_missions: "too-many",
} as const;

/** Messages the database raises about missions, as the app tells them. */
export const MISSIONS_RAISED = {
  ...LAUNCH_RAISED,
  ...COMPLETE_RAISED,
  ...RELAUNCH_RAISED,
} as const;

/** Why the missions may have changed: on any phone, or unknown after the connection was down. */
export type MissionsChange = "changed" | "reconnected";

/** How many missions a read returns at most: running ones are few, older ones are not needed. */
const READ_LIMIT = 100;

type DataClient = Pick<SupabaseClient, "from" | "rpc" | "channel" | "removeChannel">;

export type MissionsRepository = {
  /** The family's missions, the latest ending first. */
  listMissions(): Promise<Result<Mission[]>>;
  /** Launches a mission for a child; it starts now, on the database's clock. */
  launchMission(childId: string, mission: NewMission): Promise<Result<Mission, LaunchFailure>>;
  /** Gives a running mission's points, once: they come back as a line of the history. */
  completeMission(id: string): Promise<Result<PointEvent, CompleteFailure>>;
  /** Starts an expired mission again, the same, from now (on the database's clock). */
  relaunchMission(id: string): Promise<Result<Mission, RelaunchFailure>>;
  /** Withdraws (or closes) a mission; one already gone is withdrawn too. No point moves. */
  withdrawMission(id: string): Promise<Result<void>>;
  /**
   * Calls `onChange` whenever the family's missions may have changed, on any phone, or after a
   * connection (re)established. Returns a function that stops watching.
   */
  watchMissions(familyId: string, onChange: (change: MissionsChange) => void): () => void;
};

// The points that rewarded the mission, if any: one at most, as the database allows.
const COLUMNS =
  "id, child_id, title, points, duration_minutes, created_at, ends_at, point_events(id)";

const rewardSchema = z.object({ id: z.uuid() });

const rowSchema = z
  .object({
    id: z.uuid(),
    child_id: z.uuid(),
    title: z.string().min(1),
    points: z.number().int().positive(),
    duration_minutes: z.number().int().positive(),
    created_at: z.string().min(1),
    ends_at: z.string().min(1),
    // PostgREST embeds a one-to-one relation as an object or null; a list is read the same way.
    point_events: z.union([rewardSchema.nullable(), z.array(rewardSchema)]),
  })
  .transform((row): Mission => ({
    id: row.id,
    childId: row.child_id,
    title: row.title,
    points: row.points,
    durationMinutes: row.duration_minutes,
    createdAt: row.created_at,
    endsAt: row.ends_at,
    done: Array.isArray(row.point_events) ? row.point_events.length > 0 : row.point_events !== null,
  }));

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createMissionsRepository(client: () => DataClient): MissionsRepository {
  function listMissions(): Promise<Result<Mission[]>> {
    return request(
      // Row level security only returns the caller's family.
      () =>
        client()
          .from("missions")
          .select(COLUMNS)
          .order("ends_at", { ascending: false })
          .limit(READ_LIMIT),
      (data) => parse(z.array(rowSchema), data),
    );
  }

  async function launchMission(
    childId: string,
    { title, points, durationMinutes }: NewMission,
  ): Promise<Result<Mission, LaunchFailure>> {
    // The form has already explained what is wrong: this is only a safety net.
    if (
      !isReason(title) ||
      !isGiftPoints(points, MAX_POINTS_PER_GIFT) ||
      !(MISSION_DURATIONS_MINUTES as readonly number[]).includes(durationMinutes)
    ) {
      return fail("unknown");
    }
    return request(
      () =>
        client()
          .from("missions")
          .insert({
            child_id: childId,
            title: normalizeReason(title),
            points,
            duration_minutes: durationMinutes,
          })
          .select(COLUMNS)
          .single(),
      (data) => parse(rowSchema, data),
      LAUNCH_RAISED,
    );
  }

  function completeMission(id: string): Promise<Result<PointEvent, CompleteFailure>> {
    // The database finds the child, the points and the title: the app only names the mission.
    return request(
      () => client().rpc("complete_mission", { mission: id }).select(EVENT_COLUMNS).single(),
      (data) => parse(eventRowSchema, data),
      COMPLETE_RAISED,
    );
  }

  function relaunchMission(id: string): Promise<Result<Mission, RelaunchFailure>> {
    return request(
      () => client().rpc("relaunch_mission", { mission: id }).select(COLUMNS).single(),
      (data) => parse(rowSchema, data),
      RELAUNCH_RAISED,
    );
  }

  function withdrawMission(id: string): Promise<Result<void>> {
    return request(
      () => client().from("missions").delete().eq("id", id),
      // Nothing deleted means another phone withdrew it first: it is gone all the same.
      () => ok(undefined),
    );
  }

  function watchMissions(familyId: string, onChange: (change: MissionsChange) => void) {
    const data = client();
    // Realtime applies row level security to new missions; the filter only spares other
    // families' traffic. Withdrawn missions carry nothing but their id, and Realtime cannot filter
    // them by family: they only lead to a fresh read of this family's missions.
    const channel = data
      .channel(`missions:${familyId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "missions",
          filter: `family_id=eq.${familyId}`,
        },
        () => onChange("changed"),
      )
      // A mission relaunched on the other phone.
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "missions",
          filter: `family_id=eq.${familyId}`,
        },
        () => onChange("changed"),
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "missions" }, () =>
        onChange("changed"),
      )
      // A mission is done while points refer to it: new and undone points may change that.
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "point_events",
          filter: `family_id=eq.${familyId}`,
        },
        () => onChange("changed"),
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "point_events" }, () =>
        onChange("changed"),
      )
      .subscribe((status) => {
        // Changes made while the connection was down are not replayed: read again once it is up.
        if (status === "SUBSCRIBED") onChange("reconnected");
      });
    return () => {
      void data.removeChannel(channel);
    };
  }

  return {
    listMissions,
    launchMission,
    completeMission,
    relaunchMission,
    withdrawMission,
    watchMissions,
  };
}

/** Shared repository for the app. */
export const missionsRepository = createMissionsRepository(getSupabase);
