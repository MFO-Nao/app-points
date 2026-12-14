import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";
const DAVE = "00000000-0000-4000-8000-00000000000d";

let db: PGlite;
let code: string;

async function createFamily(userId: string): Promise<string> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ code: string }>("select code from public.create_family()");
    return rows[0].code;
  });
}

/** Adds a child with points, given by the same parent. */
async function addChild(userId: string, firstName: string) {
  await as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      "insert into children (first_name, color) values ($1, 'mint') returning id",
      [firstName],
    );
    await tx.query(
      "insert into point_events (child_id, points, reason) values ($1, 10, 'A mis la table')",
      [rows[0].id],
    );
  });
}

const reset = (userId: string | null) =>
  as(db, userId, (tx) => tx.query("select public.reset_family()"));

/** What the database really holds, read as its owner: row level security hides nothing. */
async function stored() {
  const { rows } = await db.query<{ children: string[]; points: number; members: number }>(
    `select
       (select coalesce(array_agg(first_name order by first_name), '{}') from children) as children,
       (select count(*)::int from point_events) as points,
       (select count(*)::int from family_members) as members`,
  );
  return rows[0];
}

describe.each(GRANT_MODES)("reset_family on a project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL, DAVE]) await createUser(db, user);
    // Alice and Bob share Léa and Tom; Carol has Zoé; Dave has no family.
    code = await createFamily(ALICE);
    await as(db, BOB, (tx) => tx.query("select public.join_family($1)", [code]));
    await createFamily(CAROL);
    await addChild(ALICE, "Léa");
    await addChild(BOB, "Tom");
    await addChild(CAROL, "Zoé");
  });

  it("deletes every child of the family and their points, whoever gave them", async () => {
    await reset(BOB);
    // Only Carol's family keeps its child; nobody lost their family.
    expect(await stored()).toEqual({ children: ["Zoé"], points: 1, members: 3 });
  });

  it("keeps the family and its code, ready for new children", async () => {
    await reset(ALICE);
    for (const parent of [ALICE, BOB]) {
      const { rows } = await as(db, parent, (tx) => tx.query("select code from families"));
      expect(rows).toEqual([{ code }]);
    }
    await addChild(BOB, "Léa");
    expect(await stored()).toMatchObject({ children: ["Léa", "Zoé"], points: 2 });
  });

  it("can be asked for twice", async () => {
    await reset(ALICE);
    await reset(ALICE);
    expect(await stored()).toMatchObject({ children: ["Zoé"] });
  });

  it("is refused to visitors and to parents without a family", async () => {
    await expect(reset(null)).rejects.toThrow(/permission denied/);
    await expect(reset(DAVE)).rejects.toThrow(/no_family/);
    expect(await stored()).toMatchObject({ children: ["Léa", "Tom", "Zoé"], points: 3 });
  });

  it("is the only way: a child cannot be deleted alone", async () => {
    await expect(
      as(db, ALICE, (tx) => tx.query("delete from children where first_name = 'Léa'")),
    ).rejects.toThrow(/permission denied/);
  });
});
