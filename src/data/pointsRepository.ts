import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { CATEGORIES, type CategoryId } from "@/config/game";
import { getSupabase } from "./supabaseClient";

/**
 * Points given to the children of the signed-in parent's family, kept in Supabase.
 * There is no way to remove points: they only add up.
 */

/** One point given. The category may be unknown to this version of the app: it is kept as is. */
export type PointEvent = {
  id: string;
  childId: string;
  categoryId: string;
  points: number;
  givenBy: string | null;
  givenAt: string;
};

/** Total of points per child id. A child without points is missing (0). */
export type PointTotals = Readonly<Record<string, number>>;

/** What can go wrong, in terms the screen can explain. */
export type PointsFailure = "network" | "unknown";

export type PointsResult<T> = { ok: true; value: T } | { ok: false; reason: PointsFailure };

type DataClient = Pick<SupabaseClient, "from" | "channel" | "removeChannel">;

export type PointsRepository = {
  /** Each child's total, summed by the database. */
  listTotals(): Promise<PointsResult<PointTotals>>;
  /** Records the points of a category for a child. */
  givePoints(childId: string, categoryId: CategoryId): Promise<PointsResult<PointEvent>>;
  /**
   * Calls `onChange` whenever the family's points may have changed: a point given or removed on
   * any phone, or a connection (re)established after a gap. Returns a function that stops watching.
   */
  watchPoints(familyId: string, onChange: () => void): () => void;
};

const EVENT_COLUMNS = "id, child_id, category_id, points, given_by, given_at";

const totalRowSchema = z.object({ child_id: z.uuid(), total: z.number().int().nonnegative() });

const eventRowSchema = z
  .object({
    id: z.uuid(),
    child_id: z.uuid(),
    category_id: z.string().min(1),
    points: z.number().int().positive(),
    given_by: z.uuid().nullable(),
    given_at: z.string().min(1),
  })
  .transform((row): PointEvent => ({
    id: row.id,
    childId: row.child_id,
    categoryId: row.category_id,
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
    categoryId: CategoryId,
  ): Promise<PointsResult<PointEvent>> {
    const category = CATEGORIES.find((candidate) => candidate.id === categoryId);
    if (!category) return { ok: false, reason: "unknown" };
    try {
      // The family, the parent and the time are filled in by the database.
      const { data, error, status } = await client()
        .from("point_events")
        .insert({ child_id: childId, category_id: category.id, points: category.points })
        .select(EVENT_COLUMNS)
        .single();
      if (error) return { ok: false, reason: failureOf(status) };
      const row = eventRowSchema.safeParse(data);
      return row.success ? { ok: true, value: row.data } : { ok: false, reason: "unknown" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  function watchPoints(familyId: string, onChange: () => void) {
    const data = client();
    // Realtime applies row level security too; the filter only spares other families' traffic.
    const channel = data
      .channel(`points:${familyId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "point_events", filter: `family_id=eq.${familyId}` },
        () => onChange(),
      )
      .subscribe((status) => {
        // Changes made while the connection was down are not replayed: read again once it is up.
        if (status === "SUBSCRIBED") onChange();
      });
    return () => {
      void data.removeChannel(channel);
    };
  }

  return { listTotals, givePoints, watchPoints };
}

/** Shared repository for the app. */
export const pointsRepository = createPointsRepository(getSupabase);
