import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { MAX_POINTS_PER_GIFT } from "@/config/game";
import { isGiftPoints, isReason, normalizeReason } from "@/domain/gift";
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

/** What can go wrong, in terms the screen can explain. */
export type PointsFailure = "network" | "unknown";

/** Undoing can also be refused by the database: the window is over, or the point is not this parent's. */
export type UndoFailure = PointsFailure | "too-late";

export type PointsResult<T> = { ok: true; value: T } | { ok: false; reason: PointsFailure };

export type UndoResult = { ok: true; value: undefined } | { ok: false; reason: UndoFailure };

type DataClient = Pick<SupabaseClient, "from" | "channel" | "removeChannel" | "auth">;

/**
 * Why the points may have changed: given, removed (undone, or erased with their child), or unknown
 * after the connection was down or the app was in the background.
 */
export type PointsChange = "given" | "removed" | "reconnected";

export type PointsRepository = {
  /** Each child's total, summed by the database. */
  listTotals(): Promise<PointsResult<PointTotals>>;
  /** Records points for a child, with the reason the parent wrote. */
  givePoints(childId: string, gift: Gift): Promise<PointsResult<PointEvent>>;
  /** A page of a child's points, newest first (page 0 is the most recent). */
  listHistory(childId: string, page: number): Promise<PointsResult<HistoryPage>>;
  /** Undoes a point; "too-late" when the database refuses (window over, or not this parent's). */
  undoPoint(id: string): Promise<UndoResult>;
  /**
   * Calls `onChange` whenever the family's points may have changed: a point given or removed on
   * any phone, or a connection (re)established after a gap. Returns a function that stops watching.
   */
  watchPoints(familyId: string, onChange: (change: PointsChange) => void): () => void;
};

const EVENT_COLUMNS = "id, child_id, category_id, reason, points, given_by, given_at";

const totalRowSchema = z.object({ child_id: z.uuid(), total: z.number().int().nonnegative() });

const eventRowSchema = z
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

/** postgrest-js answers status 0 when the request never reached the server. */
function failureOf(status: number): PointsFailure {
  return status === 0 ? "network" : "unknown";
}

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createPointsRepository(client: () => DataClient): PointsRepository {
  async function listTotals(): Promise<PointsResult<PointTotals>> {
    try {
      // Row level security only sums the points of the caller's family.
      const { data, error, status } = await client().from("child_points").select("child_id, total");
      if (error) return { ok: false, reason: failureOf(status) };
      const rows = z.array(totalRowSchema).safeParse(data);
      if (!rows.success) return { ok: false, reason: "unknown" };
      return {
        ok: true,
        value: Object.fromEntries(rows.data.map((row) => [row.child_id, row.total])),
      };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  async function givePoints(
    childId: string,
    { points, reason }: Gift,
  ): Promise<PointsResult<PointEvent>> {
    // The form has already explained what is wrong: this is only a safety net.
    if (!isGiftPoints(points, MAX_POINTS_PER_GIFT) || !isReason(reason)) {
      return { ok: false, reason: "unknown" };
    }
    try {
      // The family, the parent and the time are filled in by the database.
      const { data, error, status } = await client()
        .from("point_events")
        .insert({ child_id: childId, points, reason: normalizeReason(reason) })
        .select(EVENT_COLUMNS)
        .single();
      if (error) return { ok: false, reason: failureOf(status) };
      const row = eventRowSchema.safeParse(data);
      return row.success ? { ok: true, value: row.data } : { ok: false, reason: "unknown" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  async function listHistory(childId: string, page: number): Promise<PointsResult<HistoryPage>> {
    try {
      const data = client();
      // The session is kept on the phone: reading it makes no network call.
      const { data: auth } = await data.auth.getSession();
      const me = auth.session?.user.id;
      const from = page * HISTORY_PAGE_SIZE;
      // One more row than a page tells whether older points remain.
      const {
        data: rows,
        error,
        status,
      } = await data
        .from("point_events")
        .select(EVENT_COLUMNS)
        .eq("child_id", childId)
        .order("given_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + HISTORY_PAGE_SIZE);
      if (error) return { ok: false, reason: failureOf(status) };
      const events = z.array(eventRowSchema).safeParse(rows);
      if (!events.success) return { ok: false, reason: "unknown" };
      const entries = events.data.slice(0, HISTORY_PAGE_SIZE).map((event): HistoryEntry => ({
        ...event,
        by: event.givenBy === null ? "unknown" : event.givenBy === me ? "me" : "other",
      }));
      return { ok: true, value: { entries, hasMore: events.data.length > HISTORY_PAGE_SIZE } };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  async function undoPoint(id: string): Promise<UndoResult> {
    try {
      const { data, error, status } = await client()
        .from("point_events")
        .delete()
        .eq("id", id)
        .select("id");
      if (error) return { ok: false, reason: failureOf(status) };
      // Row level security hides what this parent may not undo: nothing deleted means too late.
      return Array.isArray(data) && data.length === 1
        ? { ok: true, value: undefined }
        : { ok: false, reason: "too-late" };
    } catch {
      return { ok: false, reason: "network" };
    }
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
