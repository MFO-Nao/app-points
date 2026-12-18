import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";

let db: PGlite;
/** Alice and Bob share a family with Léa and her routine; Carol has her own with Tom's. */
let routine: string;
let tomRoutine: string;

/** A day around the database's, as a phone sends it: 0 for today. */
async function day(offset = 0): Promise<string> {
  const { rows } = await db.query<{ day: string }>(
    "select (((now() at time zone 'utc')::date + $1::int))::text as day",
    [offset],
  );
  return rows[0].day;
}

async function setUp(userId: string, firstName: string): Promise<string> {
  return as(db, userId, async (tx) => {
    const child = await tx.query<{ id: string }>(
      "insert into children (first_name, color) values ($1, 'mint') returning id",
      [firstName],
    );
    const { rows } = await tx.query<{ id: string }>(
      `insert into routines (child_id, name, icon, tasks, points, days, starts_minutes, ends_minutes)
       values ($1, 'Routine du soir', 'moon', array['Dents', 'Pyjama'], 10, 127, 1140, 1260)
       returning id`,
      [child.rows[0].id],
    );
    return rows[0].id;
  });
}

/** Ticks a gesture as the app does (US-46): through tick_routine(). */
function tick(userId: string | null, routineId: string, index: number, onDay: string) {
  return as(db, userId, (tx) =>
    tx.query("select * from public.tick_routine($1, $2, $3)", [routineId, onDay, index]),
  );
}

async function ticks(userId: string): Promise<string[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ tick: string }>(
      "select day::text || '/' || task_index as tick from routine_ticks order by day, task_index",
    );
    return rows.map(({ tick: t }) => t);
  });
}

describe.each(GRANT_MODES)("routine ticks on a Supabase project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL]) await createUser(db, user);
    const { rows } = await as(db, ALICE, (tx) =>
      tx.query<{ code: string }>("select code from public.create_family()"),
    );
    await as(db, BOB, (tx) => tx.query("select public.join_family($1)", [rows[0].code]));
    await as(db, CAROL, (tx) => tx.query("select public.create_family()"));
    routine = await setUp(ALICE, "Léa");
    tomRoutine = await setUp(CAROL, "Tom");
  });

  it("keeps a tick in the family, once, in the name of the parent", async () => {
    const today = await day();
    await tick(ALICE, routine, 0, today);
    await tick(BOB, routine, 0, today);
    expect(await ticks(BOB)).toEqual([`${today}/0`]);
    expect(await ticks(CAROL)).toEqual([]);
    const { rows } = await db.query<{ ticked_by: string }>("select ticked_by from routine_ticks");
    expect(rows).toEqual([{ ticked_by: ALICE }]);
  });

  it("refuses a tick on another family's routine, from a visitor, or of a gesture it lacks", async () => {
    const today = await day();
    await expect(tick(ALICE, tomRoutine, 0, today)).rejects.toThrow();
    await expect(tick(null, routine, 0, today)).rejects.toThrow(/permission denied/);
    // Only through tick_routine(), so the last gesture never comes without its points.
    await expect(
      as(db, ALICE, (tx) =>
        tx.query("insert into routine_ticks (routine_id, day, task_index) values ($1, $2, 0)", [
          routine,
          today,
        ]),
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(tick(ALICE, routine, 2, today)).rejects.toThrow(/routine_tick_gone/);
    await expect(tick(ALICE, routine, -1, today)).rejects.toThrow();
    expect(await ticks(ALICE)).toEqual([]);
  });

  it("accepts the phone's day, a day ahead or behind at most", async () => {
    await tick(ALICE, routine, 0, await day(-1));
    await tick(ALICE, routine, 0, await day(1));
    await expect(tick(ALICE, routine, 0, await day(2))).rejects.toThrow(/routine_tick_day/);
    await expect(tick(ALICE, routine, 0, await day(-2))).rejects.toThrow(/routine_tick_day/);
  });

  it("clears the ticks of older days", async () => {
    const today = await day();
    // A tick left from three days ago, written past the checks.
    await db.query("set session_replication_role = replica");
    await db.query(
      `insert into routine_ticks (routine_id, family_id, day, task_index)
       select id, family_id, $2::date - 3, 0 from routines where id = $1`,
      [routine, today],
    );
    await db.query("set session_replication_role = origin");
    await tick(ALICE, routine, 1, today);
    expect(await ticks(ALICE)).toEqual([`${today}/1`]);
  });

  it("lets either parent untick, in their family only", async () => {
    const today = await day();
    await tick(ALICE, routine, 0, today);
    const other = await as(db, CAROL, (tx) => tx.query("delete from routine_ticks"));
    expect(other.affectedRows).toBe(0);
    await as(db, BOB, (tx) =>
      tx.query("delete from routine_ticks where routine_id = $1 and task_index = 0", [routine]),
    );
    expect(await ticks(ALICE)).toEqual([]);
  });

  it("forgets the ticks when the gestures change, not when the name does", async () => {
    const today = await day();
    await tick(ALICE, routine, 0, today);
    await as(db, BOB, (tx) =>
      tx.query("update routines set name = 'Le soir' where id = $1", [routine]),
    );
    expect(await ticks(ALICE)).toEqual([`${today}/0`]);
    await as(db, BOB, (tx) =>
      tx.query("update routines set tasks = array['Dents', 'Bain'] where id = $1", [routine]),
    );
    expect(await ticks(ALICE)).toEqual([]);
  });

  it("erases the ticks with their routine", async () => {
    await tick(ALICE, routine, 0, await day());
    await as(db, BOB, (tx) => tx.query("delete from routines where id = $1", [routine]));
    expect(await ticks(ALICE)).toEqual([]);
  });

  it("lets nobody choose who ticked or when", async () => {
    await expect(
      as(db, ALICE, (tx) =>
        tx.query(
          "insert into routine_ticks (routine_id, day, task_index, ticked_by) values ($1, $2, 0, $3)",
          [routine, "2026-12-18", BOB],
        ),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});
