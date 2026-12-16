import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { MAX_POINTS_PER_GIFT } from "@/config/game";
import { isGiftPoints, isReason, normalizeReason } from "@/domain/gift";
import { fail, ok, parse, request, type DataFailure, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/**
 * Points given to the children of the signed-in parent's family, kept in Supabase.
 * Points only add up; the one exception is undoing a point given by mistake, within a few
 * minutes, by the parent who gave it (the database enforces both).
 */

/** What a parent gives a child: how many points, and why. */
export type Gift = { points: number; reason: string };

/**
 * Points given. `reason` is null for those given before parents wrote it: `categoryId` tells what
 * they were for (it may be unknown to this version of the app, and is kept as is).
 */
export type PointEvent = {
  id: string;
  childId: string;
  categoryId: string;
  reason: string | null;
  points: number;
  givenBy: string | null;
  givenAt: string;
};

/** Total of points per child id. A child without points is missing (0). */
export type PointTotals = Readonly<Record<string, number>>;

/** Who gave a point, as the screen tells it: no e-mail address is ever shown. */
export type Giver = "me" | "other" | "unknown";

/** A line of a child's history. */
export type HistoryEntry = PointEvent & { by: Giver };

/** A page of history, newest first, and whether older points remain. */
export type HistoryPage = { entries: HistoryEntry[]; hasMore: boolean };

/** How many points a page of history shows. */
export const HISTORY_PAGE_SIZE = 30;

/** Undoing can also be refused by the database: the window is over, or the point is not this parent's. */
export type UndoFailure = DataFailure | "too-late";

type DataClient = Pick<SupabaseClient, "from" | "channel" | "removeChannel" | "auth">;

/**
 * Why the points may have changed: given, removed (undone, or erased with their child), or unknown
 * after the connection was down or the app was in the background.
 */
export type PointsChange = "given" | "removed" | "reconnected";

export type PointsRepository = {
  /** Each child's total, summed by the database. */
  listTotals(): Promise<Result<PointTotals>>;
  /** Records points for a child, with the reason the parent wrote. */
  givePoints(childId: string, gift: Gift): Promise<Result<PointEvent>>;
  /** A page of a child's points, newest first (page 0 is the most recent). */
  listHistory(childId: string, page: number): Promise<Result<HistoryPage>>;
  /** Undoes a point; "too-late" when the database refuses (window over, or not this parent's). */
  undoPoint(id: string): Promise<Result<void, UndoFailure>>;
  /**
   * Calls `onChange` whenever the family's points may have changed: a point given or removed on
   * any phone, or a connection (re)established after a gap. Returns a function that stops watching.
   */
  watchPoints(familyId: string, onChange: (change: PointsChange) => void): () => void;
};

export const EVENT_COLUMNS = "id, child_id, category_id, reason, points, given_by, given_at";

const totalRowSchema = z.object({ child_id: z.uuid(), total: z.number().int().nonnegative() });

/** A line of point_events, as the app reads it. */
export const eventRowSchema = z
  .object({
    id: z.uuid(),
    child_id: z.uuid(),
    category_id: z.string().min(1),
    reason: z.string().min(1).nullable(),
    points: z.number().int().positive(),
    given_by: z.uuid().nullable(),
    given_at: z.string().min(1),
  })
  .transform((row): PointEvent => ({
    id: row.id,
    childId: row.child_id,
    categoryId: row.category_id,
    reason: row.reason,
    points: row.points,
    givenBy: row.given_by,
    givenAt: row.given_at,
  }));

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createPointsRepository(client: () => DataClient): PointsRepository {
  function listTotals(): Promise<Result<PointTotals>> {
    return request(
      // Row level security only sums the points of the caller's family.
      () => client().from("child_points").select("child_id, total"),
      (data): Result<PointTotals> => {
        const rows = parse(z.array(totalRowSchema), data);
        if (!rows.ok) return rows;
        return ok(Object.fromEntries(rows.value.map((row) => [row.child_id, row.total])));
      },
    );
  }

  async function givePoints(
    childId: string,
    { points, reason }: Gift,
  ): Promise<Result<PointEvent>> {
    // The form has already explained what is wrong: this is only a safety net.
    if (!isGiftPoints(points, MAX_POINTS_PER_GIFT) || !isReason(reason)) return fail("unknown");
    // The family, the parent and the time are filled in by the database.
    return request(
      () =>
        client()
          .from("point_events")
          .insert({ child_id: childId, points, reason: normalizeReason(reason) })
          .select(EVENT_COLUMNS)
          .single(),
      (data) => parse(eventRowSchema, data),
    );
  }

  async function listHistory(childId: string, page: number): Promise<Result<HistoryPage>> {
    let me: string | undefined;
    const from = page * HISTORY_PAGE_SIZE;
    return request(
      async () => {
        const data = client();
        // The session is kept on the phone: reading it makes no network call.
        const { data: auth } = await data.auth.getSession();
        me = auth.session?.user.id;
        // One more row than a page tells whether older points remain.
        return data
          .from("point_events")
          .select(EVENT_COLUMNS)
          .eq("child_id", childId)
          .order("given_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, from + HISTORY_PAGE_SIZE);
      },
      (rows): Result<HistoryPage> => {
        const events = parse(z.array(eventRowSchema), rows);
        if (!events.ok) return events;
        const entries = events.value.slice(0, HISTORY_PAGE_SIZE).map((event): HistoryEntry => ({
          ...event,
          by: event.givenBy === null ? "unknown" : event.givenBy === me ? "me" : "other",
        }));
        return ok({ entries, hasMore: events.value.length > HISTORY_PAGE_SIZE });
      },
    );
  }

  function undoPoint(id: string): Promise<Result<void, UndoFailure>> {
    return request(
      () => client().from("point_events").delete().eq("id", id).select("id"),
      // Row level security hides what this parent may not undo: nothing deleted means too late.
      (data): Result<void, UndoFailure> => (data?.length === 1 ? ok(undefined) : fail("too-late")),
    );
  }

  function watchPoints(familyId: string, onChange: (change: PointsChange) => void) {
    const data = client();
    // Realtime applies row level security to new points; the filter only spares other families'
    // traffic. Undone points carry nothing but their id, and Realtime cannot filter them by family:
    // they are heard from every family, and only lead to a fresh read of this family's points.
    const channel = data
      .channel(`points:${familyId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "point_events",
          filter: `family_id=eq.${familyId}`,
        },
        () => onChange("given"),
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "point_events" }, () =>
        onChange("removed"),
      )
      .subscribe((status) => {
        // Changes made while the connection was down are not replayed: read again once it is up.
        if (status === "SUBSCRIBED") onChange("reconnected");
      });
    return () => {
      void data.removeChannel(channel);
    };
  }

  return { listTotals, givePoints, listHistory, undoPoint, watchPoints };
}

/** Shared repository for the app. */
export const pointsRepository = createPointsRepository(getSupabase);
