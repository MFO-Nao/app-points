import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { MAX_POINTS_PER_GIFT, MISSION_DURATIONS_MINUTES } from "@/config/game";
import { isGiftPoints, isReason, normalizeReason } from "@/domain/gift";
import { fail, ok, parse, request, type DataFailure, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/**
 * Missions the parents give the children of their family, kept in Supabase. The database sets the
 * family, the parent and the times: a mission ends `durationMinutes` after it was launched.
 */

/** What a parent asks a child: what to do, how many points it is worth, and how long it lasts. */
export type NewMission = { title: string; points: number; durationMinutes: number };

/** A mission as saved. The times are ISO dates set by the database. */
export type Mission = NewMission & {
  id: string;
  childId: string;
  createdAt: string;
  endsAt: string;
};

/** Launching can also be refused by the database: the child has too many missions running. */
export type LaunchFailure = DataFailure | "too-many";

/** Messages the database raises about missions, as the app tells them. */
export const MISSIONS_RAISED = { too_many_missions: "too-many" } as const;

/** Why the missions may have changed: on any phone, or unknown after the connection was down. */
export type MissionsChange = "changed" | "reconnected";

/** How many missions a read returns at most: running ones are few, older ones are not needed. */
const READ_LIMIT = 100;

type DataClient = Pick<SupabaseClient, "from" | "channel" | "removeChannel">;

export type MissionsRepository = {
  /** The family's missions, the latest ending first. */
  listMissions(): Promise<Result<Mission[]>>;
  /** Launches a mission for a child; it starts now, on the database's clock. */
  launchMission(childId: string, mission: NewMission): Promise<Result<Mission, LaunchFailure>>;
  /** Withdraws a mission; one already gone is withdrawn too. No point moves. */
  withdrawMission(id: string): Promise<Result<void>>;
  /**
   * Calls `onChange` whenever the family's missions may have changed, on any phone, or after a
   * connection (re)established. Returns a function that stops watching.
   */
  watchMissions(familyId: string, onChange: (change: MissionsChange) => void): () => void;
};

const COLUMNS = "id, child_id, title, points, duration_minutes, created_at, ends_at";

const rowSchema = z
  .object({
    id: z.uuid(),
    child_id: z.uuid(),
    title: z.string().min(1),
    points: z.number().int().positive(),
    duration_minutes: z.number().int().positive(),
    created_at: z.string().min(1),
    ends_at: z.string().min(1),
  })
  .transform((row): Mission => ({
    id: row.id,
    childId: row.child_id,
    title: row.title,
    points: row.points,
    durationMinutes: row.duration_minutes,
    createdAt: row.created_at,
    endsAt: row.ends_at,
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
      MISSIONS_RAISED,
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
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "missions" }, () =>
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

  return { listMissions, launchMission, withdrawMission, watchMissions };
}

/** Shared repository for the app. */
export const missionsRepository = createMissionsRepository(getSupabase);
