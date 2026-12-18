import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";

let db: PGlite;
/** Alice and Bob share a family with Léa and her two-gesture routine; Carol has her own. */
let routine: string;

type Line = {
  category_id: string;
  reason: string;
  points: number;
  given_by: string;
  routine_day: string;
};

/** A day around the database's, as a phone sends it: 0 for today. */
async function day(offset = 0): Promise<string> {
  const { rows } = await db.query<{ day: string }>(
    "select (((now() at time zone 'utc')::date + $1::int))::text as day",
    [offset],
  );
  return rows[0].day;
}

/** Ticks a gesture; returns the points it gave, if it finished the routine. */
async function tick(userId: string, index: number, onDay: string): Promise<Line[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Line>(
      `select category_id, reason, points, given_by, routine_day::text
       from public.tick_routine($1, $2, $3)`,
      [routine, onDay, index],
    );
    return rows;
  });
}

async function points(): Promise<{ points: number; routine_day: string | null }[]> {
  const { rows } = await db.query<{ points: number; routine_day: string | null }>(
    "select points, routine_day::text from point_events order by given_at",
  );
  return rows;
}

async function ticks(): Promise<number[]> {
  const { rows } = await db.query<{ task_index: number }>(
    "select task_index from routine_ticks order by task_index",
  );
  return rows.map(({ task_index }) => task_index);
}

describe.each(GRANT_MODES)(
  "routine points on a Supabase project with %s default grants",
  (mode) => {
    beforeEach(async () => {
      db = await createDatabase(mode);
      for (const user of [ALICE, BOB, CAROL]) await createUser(db, user);
      const { rows } = await as(db, ALICE, (tx) =>
        tx.query<{ code: string }>("select code from public.create_family()"),
      );
      await as(db, BOB, (tx) => tx.query("select public.join_family($1)", [rows[0].code]));
      await as(db, CAROL, (tx) => tx.query("select public.create_family()"));
      routine = await as(db, ALICE, async (tx) => {
        const child = await tx.query<{ id: string }>(
          "insert into children (first_name, color) values ('Léa', 'mint') returning id",
        );
        const created = await tx.query<{ id: string }>(
          `insert into routines (child_id, name, icon, tasks, points, days, starts_minutes, ends_minutes)
         values ($1, 'Routine du soir', 'moon', array['Dents', 'Pyjama'], 10, 127, 1140, 1260)
         returning id`,
          [child.rows[0].id],
        );
        return created.rows[0].id;
      });
    });

    it("gives the points with the last gesture, in the name of the parent who ticked it", async () => {
      const today = await day();
      expect(await tick(ALICE, 1, today)).toEqual([]);
      expect(await points()).toEqual([]);
      expect(await tick(BOB, 0, today)).toEqual([
        {
          category_id: "routine",
          reason: "Routine du soir",
          points: 10,
          given_by: BOB,
          routine_day: today,
        },
      ]);
      expect(await points()).toEqual([{ points: 10, routine_day: today }]);
    });

    it("gives them once a day, even when both phones tick the last gesture", async () => {
      const today = await day();
      await tick(ALICE, 0, today);
      expect(await tick(ALICE, 1, today)).toHaveLength(1);
      expect(await tick(BOB, 1, today)).toEqual([]);
      expect(await tick(BOB, 0, today)).toEqual([]);
      // Another day is another routine.
      const yesterday = await day(-1);
      await tick(ALICE, 0, yesterday);
      expect(await tick(ALICE, 1, yesterday)).toHaveLength(1);
      expect(await points()).toHaveLength(2);
    });

    it("refuses the ticks of another family", async () => {
      const today = await day();
      await expect(
        as(db, CAROL, (tx) =>
          tx.query("select * from public.tick_routine($1, $2, 0)", [routine, today]),
        ),
      ).rejects.toThrow(/routine_tick_gone/);
      expect(await ticks()).toEqual([]);
    });

    it("keeps a finished routine finished: its gestures cannot be unticked by hand", async () => {
      const today = await day();
      await tick(ALICE, 0, today);
      await tick(ALICE, 1, today);
      await expect(
        as(db, BOB, (tx) => tx.query("delete from routine_ticks where task_index = 0")),
      ).rejects.toThrow(/routine_done/);
      expect(await ticks()).toEqual([0, 1]);
    });

    it("unticks the last gesture when its points are undone, so it can be finished again", async () => {
      const today = await day();
      await tick(ALICE, 1, today);
      await tick(ALICE, 0, today);
      const undone = await as(db, ALICE, (tx) => tx.query("delete from point_events"));
      expect(undone.affectedRows).toBe(1);
      expect(await ticks()).toEqual([1]);
      expect(await tick(BOB, 0, today)).toHaveLength(1);
      expect(await points()).toEqual([{ points: 10, routine_day: today }]);
    });

    it("lets no parent write the routine of a point", async () => {
      await expect(
        as(db, ALICE, (tx) =>
          tx.query(
            `insert into point_events (child_id, category_id, reason, points, routine_id)
           select child_id, 'routine', 'Routine du soir', 10, id from routines`,
          ),
        ),
      ).rejects.toThrow(/permission denied/);
      await expect(
        db.query(
          `insert into point_events (family_id, child_id, category_id, points)
         select family_id, child_id, 'routine', 10 from routines`,
        ),
      ).rejects.toThrow(/point_events_routine_needs_reason/);
    });

    it("keeps the points when the routine goes, or its gestures change", async () => {
      const today = await day();
      await tick(ALICE, 0, today);
      await tick(ALICE, 1, today);
      await as(db, BOB, (tx) =>
        tx.query("update routines set tasks = array['Dents', 'Bain'] where id = $1", [routine]),
      );
      expect(await ticks()).toEqual([]);
      // Ticked again the same day, it gives nothing more.
      await tick(ALICE, 0, today);
      expect(await tick(ALICE, 1, today)).toEqual([]);
      await as(db, BOB, (tx) => tx.query("delete from routines where id = $1", [routine]));
      expect(await ticks()).toEqual([]);
      expect(await points()).toEqual([{ points: 10, routine_day: today }]);
    });

    it("erases everything with the family", async () => {
      const today = await day();
      await tick(ALICE, 0, today);
      await tick(ALICE, 1, today);
      await as(db, BOB, (tx) => tx.query("select public.reset_family()"));
      expect(await points()).toEqual([]);
      expect(await ticks()).toEqual([]);
    });
  },
);
