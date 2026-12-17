import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";
const DAVE = "00000000-0000-4000-8000-00000000000d";

type Sleep = {
  family_id: string;
  child_id: string;
  asleep: boolean;
  changed_by: string | null;
  changed_now: boolean;
};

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

async function setAsleep(
  userId: string | null,
  childId: string,
  asleep: boolean | null,
): Promise<Sleep> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Sleep>(
      `select family_id, child_id, asleep, changed_by, changed_at = now() as changed_now
       from public.set_asleep($1, $2)`,
      [childId, asleep],
    );
    return rows[0];
  });
}

async function visibleSleeps(userId: string | null): Promise<string[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ child_id: string }>("select child_id from sleeps");
    return rows.map((row) => row.child_id);
  });
}

describe.each(GRANT_MODES)("sleeps on a Supabase project with %s default grants", (mode) => {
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

  it("puts the creature to bed now, with the family and the parent, then wakes it up", async () => {
    expect(await setAsleep(BOB, lea, true)).toEqual({
      family_id: aliceFamily,
      child_id: lea,
      asleep: true,
      changed_by: BOB,
      changed_now: true,
    });
    expect(await setAsleep(ALICE, lea, false)).toMatchObject({ asleep: false, changed_by: ALICE });
    expect(await db.query("select count(*)::int as n from sleeps")).toMatchObject({
      rows: [{ n: 1 }],
    });
  });

  it("leaves it as asked when both phones do the same, and wakes it when told nothing", async () => {
    await setAsleep(ALICE, lea, true);
    expect(await setAsleep(BOB, lea, true)).toMatchObject({ asleep: true });
    expect(await setAsleep(BOB, lea, null)).toMatchObject({ asleep: false });
  });

  it("hides sleeps from other families, parents without a family and visitors", async () => {
    await setAsleep(ALICE, lea, true);
    await setAsleep(CAROL, tom, true);
    expect(await visibleSleeps(BOB)).toEqual([lea]);
    expect(await visibleSleeps(CAROL)).toEqual([tom]);
    expect(await visibleSleeps(DAVE)).toEqual([]);
    await expect(visibleSleeps(null)).rejects.toThrow(/permission denied/);
  });

  it("refuses a child of another family, a parent without one, or a visitor", async () => {
    await expect(setAsleep(ALICE, tom, true)).rejects.toThrow(/child_gone/);
    await expect(setAsleep(DAVE, lea, true)).rejects.toThrow(/child_gone/);
    await expect(setAsleep(null, lea, true)).rejects.toThrow(/permission denied/);
  });

  it("never lets parents write sleeps themselves", async () => {
    await setAsleep(ALICE, lea, true);
    for (const query of [
      "insert into sleeps (child_id, asleep) values ($1, true)",
      "update sleeps set asleep = false where child_id = $1",
      "delete from sleeps where child_id = $1",
    ]) {
      await expect(as(db, ALICE, (tx) => tx.query(query, [lea]))).rejects.toThrow(
        /permission denied/,
      );
    }
  });

  it("erases a child's sleep with the child, when the game starts over", async () => {
    await setAsleep(ALICE, lea, true);
    await setAsleep(CAROL, tom, true);
    await as(db, BOB, (tx) => tx.query("select public.reset_family()"));
    expect(await db.query("select child_id from sleeps")).toMatchObject({
      rows: [{ child_id: tom }],
    });
  });

  it("is published to Realtime", async () => {
    const { rows } = await db.query(
      "select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'sleeps'",
    );
    expect(rows).toHaveLength(1);
  });
});
