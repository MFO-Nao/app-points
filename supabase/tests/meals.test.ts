import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { MEAL_FULL_MINUTES } from "../../src/config/game";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";
const DAVE = "00000000-0000-4000-8000-00000000000d";

type Meal = { family_id: string; child_id: string; fed_by: string | null; eaten_now: boolean };

let db: PGlite;
/** Alice and Bob share a family with Léa; Carol has her own with Tom; Dave has none. */
let aliceFamily: string;
let lea: string;
let tom: string;

async function createFamily(userId: string): Promise<{ id: string; code: string }> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string; code: string }>(
      "select id, code from public.create_family()",
    );
    return rows[0];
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

async function feed(
  userId: string | null,
  childId: string,
  minutes: number | null = MEAL_FULL_MINUTES,
): Promise<Meal> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Meal>(
      `select family_id, child_id, fed_by, eaten_at = now() as eaten_now
       from public.feed($1, $2)`,
      [childId, minutes],
    );
    return rows[0];
  });
}

async function visibleMeals(userId: string | null): Promise<string[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ child_id: string }>("select child_id from meals");
    return rows.map((row) => row.child_id);
  });
}

/** Moves every meal back in time, as if it had been eaten `minutes` earlier. */
async function age(minutes: number) {
  await db.query("update meals set eaten_at = eaten_at - make_interval(mins => $1)", [minutes]);
}

describe.each(GRANT_MODES)("meals on a Supabase project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL, DAVE]) await createUser(db, user);
    const family = await createFamily(ALICE);
    aliceFamily = family.id;
    await as(db, BOB, (tx) => tx.query("select public.join_family($1)", [family.code]));
    await createFamily(CAROL);
    lea = await addChild(ALICE, "Léa");
    tom = await addChild(CAROL, "Tom");
  });

  it("records the meal now, with the family and the parent", async () => {
    expect(await feed(BOB, lea)).toEqual({
      family_id: aliceFamily,
      child_id: lea,
      fed_by: BOB,
      eaten_now: true,
    });
    expect(await visibleMeals(ALICE)).toEqual([lea]);
  });

  it("hides meals from other families, parents without a family and visitors", async () => {
    await feed(ALICE, lea);
    await feed(CAROL, tom);
    expect(await visibleMeals(BOB)).toEqual([lea]);
    expect(await visibleMeals(CAROL)).toEqual([tom]);
    expect(await visibleMeals(DAVE)).toEqual([]);
    await expect(visibleMeals(null)).rejects.toThrow(/permission denied/);
  });

  it("refuses to feed a child of another family, from a parent without one, or a visitor", async () => {
    await expect(feed(ALICE, tom)).rejects.toThrow(/child_gone/);
    await expect(feed(DAVE, lea)).rejects.toThrow(/child_gone/);
    await expect(feed(null, lea)).rejects.toThrow(/permission denied/);
  });

  it("refuses a second meal while the creature is full, from either phone", async () => {
    await feed(ALICE, lea);
    await expect(feed(BOB, lea)).rejects.toThrow(/still_full/);
    // Another child is hungry still.
    await feed(BOB, await addChild(ALICE, "Noé"));
    await age(MEAL_FULL_MINUTES - 1);
    await expect(feed(ALICE, lea)).rejects.toThrow(/still_full/);
    await age(1);
    await feed(ALICE, lea);
    expect(await visibleMeals(ALICE)).toHaveLength(3);
  });

  it.each([
    ["no time", 0, 1],
    ["a negative time", -30, 1],
    ["no value", null, 1],
    ["more than a day", 100_000, 24 * 60],
  ])("keeps %s full between a minute and a day", async (_, minutes, kept) => {
    await feed(ALICE, lea, minutes);
    await age(kept - 1);
    await expect(feed(ALICE, lea, minutes)).rejects.toThrow(/still_full/);
    await age(1);
    await feed(ALICE, lea, minutes);
  });

  it("never lets parents write meals themselves", async () => {
    await feed(ALICE, lea);
    for (const query of [
      "insert into meals (child_id) values ($1)",
      "update meals set eaten_at = now() - interval '1 day' where child_id = $1",
      "update meals set cleaned_at = now() where child_id = $1",
      "delete from meals where child_id = $1",
    ]) {
      await expect(as(db, ALICE, (tx) => tx.query(query, [lea]))).rejects.toThrow(
        /permission denied/,
      );
    }
  });

  it("erases a child's meals with the child, when the game starts over", async () => {
    await feed(ALICE, lea);
    await feed(CAROL, tom);
    await as(db, BOB, (tx) => tx.query("select public.reset_family()"));
    expect(await db.query("select child_id from meals")).toMatchObject({
      rows: [{ child_id: tom }],
    });
  });

  it("cleans a poop once, from either phone, never another family's", async () => {
    await feed(ALICE, lea);
    const meal = await db.query<{ id: string }>("select id from meals where child_id = $1", [lea]);
    const clean = (userId: string | null) =>
      as(db, userId, async (tx) => {
        const { rows } = await tx.query<{ cleaned_now: boolean }>(
          "select cleaned_at = now() as cleaned_now from public.clean_poop($1)",
          [meal.rows[0].id],
        );
        return rows[0];
      });
    await expect(clean(CAROL)).rejects.toThrow(/meal_gone/);
    await expect(clean(DAVE)).rejects.toThrow(/meal_gone/);
    await expect(clean(null)).rejects.toThrow(/permission denied/);
    expect(await clean(BOB)).toEqual({ cleaned_now: true });
    await expect(clean(ALICE)).rejects.toThrow(/poop_cleaned/);
  });

  it("is published to Realtime", async () => {
    const { rows } = await db.query(
      "select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'meals'",
    );
    expect(rows).toHaveLength(1);
  });
});
