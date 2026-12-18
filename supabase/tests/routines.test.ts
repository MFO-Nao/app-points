import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_POINTS_PER_GIFT,
  MAX_ROUTINE_TASKS,
  MAX_ROUTINES,
  ROUTINE_ICONS,
} from "../../src/config/game";
import { ROUTINE_NAME_MAX_LENGTH, ROUTINE_TASK_MAX_LENGTH } from "../../src/domain/routine";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";

/** Routines a child may have, a safety net of the database (not a game value). */
const ROUTINES_CAP = 20;
/** Things to do in a routine, a safety net of the database (not a game value). */
const TASKS_CAP = 20;

type NewRoutine = {
  name?: string;
  icon?: string;
  tasks?: string[];
  points?: number;
  days?: number;
  starts?: number;
  ends?: number;
};

let db: PGlite;
/** Alice and Bob share a family with Léa; Carol has her own with Tom. */
let lea: string;
let tom: string;

async function createFamily(userId: string): Promise<string> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ code: string }>("select code from public.create_family()");
    return rows[0].code;
  });
}

async function addChild(userId: string, firstName: string): Promise<string> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      "insert into children (first_name, color) values ($1, 'mint') returning id",
      [firstName],
    );
    return rows[0].id;
  });
}

async function add(userId: string | null, childId: string, routine: NewRoutine = {}) {
  const {
    name = "Routine du soir",
    icon = "moon",
    tasks = ["Se laver les dents", "Mettre son pyjama"],
    points = 10,
    days = 127,
    starts = 1140,
    ends = 1260,
  } = routine;
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string; created_by: string; family_ok: boolean }>(
      `insert into routines (child_id, name, icon, tasks, points, days, starts_minutes, ends_minutes)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       returning id, created_by, family_id = public.my_family_id() as family_ok`,
      [childId, name, icon, tasks, points, days, starts, ends],
    );
    return rows[0];
  });
}

async function visible(userId: string): Promise<string[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ name: string }>("select name from routines order by name");
    return rows.map(({ name }) => name);
  });
}

describe.each(GRANT_MODES)("routines on a Supabase project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL]) await createUser(db, user);
    const code = await createFamily(ALICE);
    await as(db, BOB, (tx) => tx.query("select public.join_family($1)", [code]));
    await createFamily(CAROL);
    lea = await addChild(ALICE, "Léa");
    tom = await addChild(CAROL, "Tom");
  });

  it("keeps a routine in the family, in the name of the parent who prepared it", async () => {
    const routine = await add(ALICE, lea);
    expect(routine).toMatchObject({ created_by: ALICE, family_ok: true });
    expect(await visible(BOB)).toEqual(["Routine du soir"]);
    expect(await visible(CAROL)).toEqual([]);
  });

  it("refuses a routine for another family's child, or from a visitor", async () => {
    await expect(add(ALICE, tom)).rejects.toThrow();
    await expect(add(null, lea)).rejects.toThrow(/permission denied/);
  });

  it("accepts the game's limits and pictures", async () => {
    for (const { id } of ROUTINE_ICONS) await add(ALICE, lea, { icon: id });
    await add(BOB, lea, {
      name: "a".repeat(ROUTINE_NAME_MAX_LENGTH),
      tasks: Array.from({ length: MAX_ROUTINE_TASKS }, () => "é".repeat(ROUTINE_TASK_MAX_LENGTH)),
      points: MAX_POINTS_PER_GIFT,
      days: 1,
      starts: 0,
      ends: 1425,
    });
    expect(MAX_ROUTINES).toBeLessThanOrEqual(ROUTINES_CAP);
    expect(MAX_ROUTINE_TASKS).toBeLessThanOrEqual(TASKS_CAP);
  });

  it("knows the same pictures as the game, no more", async () => {
    const { rows } = await db.query<{ definition: string }>(
      `select pg_get_constraintdef(oid) as definition from pg_constraint
       where conrelid = 'public.routines'::regclass and pg_get_constraintdef(oid) like '%icon%'`,
    );
    const known = [...rows[0].definition.matchAll(/'(\w+)'/g)].map((match) => match[1]);
    expect(known.sort()).toEqual(ROUTINE_ICONS.map(({ id }) => id).sort());
  });

  it("refuses what the app never sends", async () => {
    const refused: NewRoutine[] = [
      { name: "" },
      { name: " Soir" },
      { name: "a".repeat(31) },
      { icon: "rocket" },
      { tasks: [] },
      { tasks: ["Dents", ""] },
      { tasks: ["Dents "] },
      { tasks: ["a".repeat(41)] },
      { tasks: Array.from({ length: TASKS_CAP + 1 }, () => "Dents") },
      { points: 0 },
      { points: 1001 },
      { days: 0 },
      { days: 128 },
      { starts: 1260, ends: 1140 },
      { starts: 1140, ends: 1140 },
      { starts: -1 },
      { ends: 1440 },
    ];
    for (const routine of refused) {
      await expect(add(ALICE, lea, routine), JSON.stringify(routine)).rejects.toThrow();
    }
    expect(await visible(ALICE)).toEqual([]);
  });

  it("caps the routines of a child, as a safety net", async () => {
    for (let i = 0; i < ROUTINES_CAP; i++) await add(ALICE, lea, { name: `Routine ${i}` });
    await expect(add(BOB, lea)).rejects.toThrow(/too_many_routines/);
  });

  it("lets either parent change a routine, never who it is for, nor another family's", async () => {
    const { id } = await add(ALICE, lea);
    const before = await db.query<{ tasks_changed_at: string }>(
      "select tasks_changed_at from routines",
    );
    await new Promise((resolve) => setTimeout(resolve, 5));
    await as(db, BOB, (tx) =>
      tx.query("update routines set name = 'Le soir', points = 15 where id = $1", [id]),
    );
    const named = await db.query<{ name: string; points: number; tasks_changed_at: string }>(
      "select name, points, tasks_changed_at from routines",
    );
    // The things to do did not change: their ticks of the day stay.
    expect(named.rows[0]).toMatchObject({
      name: "Le soir",
      points: 15,
      tasks_changed_at: before.rows[0].tasks_changed_at,
    });
    await as(db, BOB, (tx) =>
      tx.query("update routines set tasks = array['Dents'] where id = $1", [id]),
    );
    const changed = await db.query<{ tasks_changed_at: string }>(
      "select tasks_changed_at from routines",
    );
    expect(changed.rows[0].tasks_changed_at).not.toBe(before.rows[0].tasks_changed_at);

    await expect(
      as(db, BOB, (tx) => tx.query("update routines set child_id = $1 where id = $2", [tom, id])),
    ).rejects.toThrow(/permission denied/);
    const other = await as(db, CAROL, (tx) =>
      tx.query("update routines set name = 'Pris' where id = $1", [id]),
    );
    expect(other.affectedRows).toBe(0);
    await expect(
      as(db, BOB, (tx) => tx.query("update routines set tasks = array[''] where id = $1", [id])),
    ).rejects.toThrow(/routine_task_invalid/);
  });

  it("lets either parent delete a routine of the family only", async () => {
    const { id } = await add(ALICE, lea);
    const other = await as(db, CAROL, (tx) => tx.query("delete from routines where id = $1", [id]));
    expect(other.affectedRows).toBe(0);
    await as(db, BOB, (tx) => tx.query("delete from routines where id = $1", [id]));
    expect(await visible(ALICE)).toEqual([]);
  });

  it("erases the routines with the children, on a reset", async () => {
    await add(ALICE, lea);
    await as(db, ALICE, (tx) => tx.query("select public.reset_family()"));
    const { rows } = await db.query("select 1 from routines");
    expect(rows).toEqual([]);
  });
});
