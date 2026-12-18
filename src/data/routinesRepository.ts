import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import {
  MAX_POINTS_PER_GIFT,
  MAX_ROUTINE_TASKS,
  ROUTINE_ICONS,
  type RoutineIconId,
} from "@/config/game";
import { isGiftPoints } from "@/domain/gift";
import {
  areRoutineTasks,
  isDays,
  isRoutineName,
  isWindow,
  normalizeText,
  type Tick,
} from "@/domain/routine";
import { EVENT_COLUMNS, eventRowSchema, type PointEvent } from "./pointsRepository";
import { fail, ok, parse, request, type DataFailure, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/**
 * The routines the parents prepare for the children of their family (US-44), kept in Supabase.
 * The database sets the family, the parent and the times.
 */

/** What a routine is: its name, picture, things to do, points, days and hours. */
export type RoutineDraft = {
  name: string;
  icon: RoutineIconId;
  tasks: string[];
  points: number;
  /** Bits, Monday first (src/domain/routine.ts). */
  days: number;
  /** Minutes from midnight. */
  startsMinutes: number;
  endsMinutes: number;
};

/** A routine as saved. `tasksChangedAt` is when its things to do last changed (ISO date). */
export type Routine = RoutineDraft & { id: string; childId: string; tasksChangedAt: string };

/** A gesture ticked on a day, on the phone's clock (« 2026-12-18 »), counted from 0. */
export type RoutineTick = Tick;

/** Ticking can also be refused: the routine or the gesture is gone, or the day is too far. */
export type TickFailure = DataFailure | "gone";

const TICK_RAISED = { routine_tick_gone: "gone", routine_tick_day: "unknown" } as const;

/** Unticking can also be refused: the routine is finished, its points given (US-46). */
export type UntickFailure = DataFailure | "done";

const UNTICK_RAISED = { routine_done: "done" } as const;

/** Adding can also be refused by the database: the child has too many routines. */
export type SaveFailure = DataFailure | "too-many" | "gone";

/** What saving a routine may meet in the database, as the app tells it. */
const SAVE_RAISED: Readonly<Record<string, SaveFailure>> = {
  too_many_routines: "too-many",
  // The form already checks each thing to do: only a direct call meets this one.
  routine_task_invalid: "unknown",
  ...TICK_RAISED,
};

/** Messages the database raises about routines, as the app tells them. */
export const ROUTINES_RAISED: Readonly<Record<string, SaveFailure | UntickFailure>> = {
  ...SAVE_RAISED,
  ...UNTICK_RAISED,
};

/** Why the routines may have changed: on any phone, or unknown after the connection was down. */
export type RoutinesChange = "changed" | "reconnected";

type DataClient = Pick<SupabaseClient, "from" | "rpc" | "channel" | "removeChannel">;

export type RoutinesRepository = {
  /** The family's routines, the earliest first. */
  listRoutines(): Promise<Result<Routine[]>>;
  addRoutine(childId: string, routine: RoutineDraft): Promise<Result<Routine, SaveFailure>>;
  /** Changes a routine; one deleted meanwhile on the other phone is « gone ». */
  updateRoutine(id: string, routine: RoutineDraft): Promise<Result<Routine, SaveFailure>>;
  /** The family's ticks: the database keeps those of the last days only. */
  listTicks(): Promise<Result<RoutineTick[]>>;
  /**
   * Ticks a gesture; one the other phone ticked first is ticked all the same. The last one
   * finishes the routine: the points it gave come back, once a day (US-46), else null.
   */
  tick(tick: RoutineTick): Promise<Result<PointEvent | null, TickFailure>>;
  /** Unticks a gesture; one already unticked is unticked all the same. */
  untick(tick: RoutineTick): Promise<Result<void, UntickFailure>>;
  /** Deletes a routine; one already gone is deleted too. No point moves. */
  deleteRoutine(id: string): Promise<Result<void>>;
  /** Calls `onChange` whenever the family's routines may have changed. Returns a stop function. */
  watchRoutines(familyId: string, onChange: (change: RoutinesChange) => void): () => void;
};

const COLUMNS =
  "id, child_id, name, icon, tasks, points, days, starts_minutes, ends_minutes, tasks_changed_at";

const ICON_IDS = ROUTINE_ICONS.map(({ id }) => id) as [RoutineIconId, ...RoutineIconId[]];

const rowSchema = z
  .object({
    id: z.uuid(),
    child_id: z.uuid(),
    name: z.string().min(1),
    icon: z.enum(ICON_IDS),
    tasks: z.array(z.string().min(1)).min(1),
    points: z.number().int().positive(),
    days: z.number().int().min(1).max(127),
    starts_minutes: z.number().int().min(0),
    ends_minutes: z.number().int().min(1),
    tasks_changed_at: z.string().min(1),
  })
  .transform((row): Routine => ({
    id: row.id,
    childId: row.child_id,
    name: row.name,
    icon: row.icon,
    tasks: row.tasks,
    points: row.points,
    days: row.days,
    startsMinutes: row.starts_minutes,
    endsMinutes: row.ends_minutes,
    tasksChangedAt: row.tasks_changed_at,
  }));

const tickSchema = z
  .object({
    routine_id: z.uuid(),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    task_index: z.number().int().min(0),
  })
  .transform((row): RoutineTick => ({
    routineId: row.routine_id,
    day: row.day,
    taskIndex: row.task_index,
  }));

/** True when the form let through only what the game allows: the database checks the rest. */
function isDraft(routine: RoutineDraft): boolean {
  return (
    isRoutineName(routine.name) &&
    ICON_IDS.includes(routine.icon) &&
    areRoutineTasks(routine.tasks, MAX_ROUTINE_TASKS) &&
    isGiftPoints(routine.points, MAX_POINTS_PER_GIFT) &&
    isDays(routine.days) &&
    isWindow(routine.startsMinutes, routine.endsMinutes)
  );
}

function toRow(routine: RoutineDraft) {
  return {
    name: normalizeText(routine.name),
    icon: routine.icon,
    tasks: routine.tasks.map(normalizeText),
    points: routine.points,
    days: routine.days,
    starts_minutes: routine.startsMinutes,
    ends_minutes: routine.endsMinutes,
  };
}

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createRoutinesRepository(client: () => DataClient): RoutinesRepository {
  function listRoutines(): Promise<Result<Routine[]>> {
    return request(
      // Row level security only returns the caller's family.
      () => client().from("routines").select(COLUMNS).order("created_at", { ascending: true }),
      (data) => parse(z.array(rowSchema), data),
    );
  }

  async function addRoutine(
    childId: string,
    routine: RoutineDraft,
  ): Promise<Result<Routine, SaveFailure>> {
    // The form has already explained what is wrong: this is only a safety net.
    if (!isDraft(routine)) return fail("unknown");
    return request(
      () =>
        client()
          .from("routines")
          .insert({ child_id: childId, ...toRow(routine) })
          .select(COLUMNS)
          .single(),
      (data) => parse(rowSchema, data),
      SAVE_RAISED,
    );
  }

  async function updateRoutine(
    id: string,
    routine: RoutineDraft,
  ): Promise<Result<Routine, SaveFailure>> {
    if (!isDraft(routine)) return fail("unknown");
    return request(
      () => client().from("routines").update(toRow(routine)).eq("id", id).select(COLUMNS),
      // Nothing changed means the other phone deleted it first.
      (data) => {
        const rows = parse(z.array(rowSchema), data);
        if (!rows.ok) return rows;
        return rows.value.length === 0 ? fail("gone") : ok(rows.value[0]);
      },
      SAVE_RAISED,
    );
  }

  function listTicks(): Promise<Result<RoutineTick[]>> {
    return request(
      () => client().from("routine_ticks").select("routine_id, day, task_index"),
      (data) => parse(z.array(tickSchema), data),
    );
  }

  function tick({
    routineId,
    day,
    taskIndex,
  }: RoutineTick): Promise<Result<PointEvent | null, TickFailure>> {
    // The database finds the points and the name: the app only names the gesture.
    return request(
      () =>
        client()
          .rpc("tick_routine", { routine: routineId, day, task: taskIndex })
          .select(EVENT_COLUMNS),
      (data) => {
        const given = parse(z.array(eventRowSchema).max(1), data);
        return given.ok ? ok(given.value[0] ?? null) : given;
      },
      TICK_RAISED,
    );
  }

  function untick({
    routineId,
    day,
    taskIndex,
  }: RoutineTick): Promise<Result<void, UntickFailure>> {
    return request(
      () =>
        client()
          .from("routine_ticks")
          .delete()
          .eq("routine_id", routineId)
          .eq("day", day)
          .eq("task_index", taskIndex),
      () => ok(undefined),
      UNTICK_RAISED,
    );
  }

  function deleteRoutine(id: string): Promise<Result<void>> {
    return request(
      () => client().from("routines").delete().eq("id", id),
      // Nothing deleted means another phone deleted it first: it is gone all the same.
      () => ok(undefined),
    );
  }

  function watchRoutines(familyId: string, onChange: (change: RoutinesChange) => void) {
    const data = client();
    // Realtime applies row level security; the filter only spares other families' traffic.
    // Deleted routines carry nothing but their id: they only lead to a fresh read.
    const channel = data
      .channel(`routines:${familyId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "routines",
          filter: `family_id=eq.${familyId}`,
        },
        () => onChange("changed"),
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "routines",
          filter: `family_id=eq.${familyId}`,
        },
        () => onChange("changed"),
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "routines" }, () =>
        onChange("changed"),
      )
      // A gesture ticked or unticked on the other phone.
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "routine_ticks",
          filter: `family_id=eq.${familyId}`,
        },
        () => onChange("changed"),
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "routine_ticks" }, () =>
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
    listRoutines,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    listTicks,
    tick,
    untick,
    watchRoutines,
  };
}

/** Shared repository for the app. */
export const routinesRepository = createRoutinesRepository(getSupabase);
