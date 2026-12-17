import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { CARE_POINTS, MEAL_FULL_MINUTES } from "../../src/config/game";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";

type Point = { child_id: string; category_id: string; points: number; given_by: string };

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

/** Feeds a child, sending the care points as the app does (none, like an old app, if left out). */
async function feed(userId: string, childId: string, points?: number | null): Promise<string> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      points === undefined
        ? "select id from public.feed($1, $2)"
        : "select id from public.feed($1, $2, $3)",
      points === undefined ? [childId, MEAL_FULL_MINUTES] : [childId, MEAL_FULL_MINUTES, points],
    );
    return rows[0].id;
  });
}

async function clean(userId: string, mealId: string, points?: number): Promise<void> {
  await as(db, userId, (tx) =>
    points === undefined
      ? tx.query("select public.clean_poop($1)", [mealId])
      : tx.query("select public.clean_poop($1, $2)", [mealId, points]),
  );
}

async function points(): Promise<Point[]> {
  const { rows } = await db.query<Point>(
    "select child_id, category_id, points, given_by from point_events order by given_at, category_id",
  );
  return rows;
}

describe.each(GRANT_MODES)("care points on a Supabase project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL]) await createUser(db, user);
    const code = await createFamily(ALICE);
    await as(db, BOB, (tx) => tx.query("select public.join_family($1)", [code]));
    await createFamily(CAROL);
    lea = await addChild(ALICE, "Léa");
    tom = await addChild(CAROL, "Tom");
  });

  it("gives the child the care points with each meal and each poop cleaned", async () => {
    const meal = await feed(ALICE, lea, CARE_POINTS);
    await clean(BOB, meal, CARE_POINTS);
    expect(await points()).toEqual([
      { child_id: lea, category_id: "meal", points: CARE_POINTS, given_by: ALICE },
      { child_id: lea, category_id: "poop", points: CARE_POINTS, given_by: BOB },
    ]);
  });

  it("gives nothing for a meal refused or a poop already cleaned", async () => {
    const meal = await feed(ALICE, lea, CARE_POINTS);
    await expect(feed(BOB, lea, CARE_POINTS)).rejects.toThrow(/still_full/);
    await clean(ALICE, meal, CARE_POINTS);
    await expect(clean(BOB, meal, CARE_POINTS)).rejects.toThrow(/poop_cleaned/);
    await expect(clean(CAROL, meal, CARE_POINTS)).rejects.toThrow(/meal_gone/);
    await expect(feed(ALICE, tom, CARE_POINTS)).rejects.toThrow(/child_gone/);
    expect((await points()).map(({ category_id }) => category_id)).toEqual(["meal", "poop"]);
  });

  it("gives no point to an app that sends none, and keeps the points between 0 and 10", async () => {
    const first = await feed(ALICE, lea);
    await clean(ALICE, first);
    await clean(ALICE, await feed(ALICE, await addChild(BOB, "Noé"), 0), 50);
    await feed(ALICE, await addChild(BOB, "Ana"), -3);
    await feed(ALICE, await addChild(BOB, "Ben"), null);
    expect((await points()).map(({ category_id, points }) => [category_id, points])).toEqual([
      ["poop", 10],
    ]);
  });

  it("gives nothing for going to bed or waking up", async () => {
    await as(db, ALICE, (tx) => tx.query("select public.set_asleep($1, true)", [lea]));
    await as(db, BOB, (tx) => tx.query("select public.set_asleep($1, false)", [lea]));
    expect(await points()).toEqual([]);
  });

  it("never lets a parent undo points given by a care, unlike a gift", async () => {
    await clean(ALICE, await feed(ALICE, lea, CARE_POINTS), CARE_POINTS);
    await as(db, ALICE, (tx) =>
      tx.query("insert into point_events (child_id, category_id, points) values ($1, 'gift', 1)", [
        lea,
      ]),
    );
    const undone = await as(db, ALICE, async (tx) => {
      const { rows } = await tx.query<{ category_id: string }>(
        "delete from point_events returning category_id",
      );
      return rows.map(({ category_id }) => category_id);
    });
    expect(undone).toEqual(["gift"]);
    expect((await points()).map(({ category_id }) => category_id).sort()).toEqual(["meal", "poop"]);
  });
});
