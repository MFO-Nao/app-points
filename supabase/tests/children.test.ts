import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";
const DAVE = "00000000-0000-4000-8000-00000000000d";

type Child = { id: string; family_id: string; first_name: string; color: string };

let db: PGlite;
/** Alice and Bob share a family; Carol has her own; Dave has none. */
let aliceFamily: string;
let carolFamily: string;

async function createFamily(userId: string): Promise<{ id: string; code: string }> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string; code: string }>(
      "select id, code from public.create_family()",
    );
    return rows[0];
  });
}

async function addChild(userId: string, firstName: string, color = "mint"): Promise<Child> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Child>(
      "insert into children (first_name, color) values ($1, $2) returning id, family_id, first_name, color",
      [firstName, color],
    );
    return rows[0];
  });
}

async function visibleChildren(userId: string | null): Promise<string[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ first_name: string }>(
      "select first_name from children order by first_name",
    );
    return rows.map((row) => row.first_name);
  });
}

describe.each(GRANT_MODES)("on a Supabase project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL, DAVE]) await createUser(db, user);
    const family = await createFamily(ALICE);
    aliceFamily = family.id;
    await as(db, BOB, (tx) => tx.query("select public.join_family($1)", [family.code]));
    carolFamily = (await createFamily(CAROL)).id;
  });

  it("puts a new child in the parent's family, seen by both parents", async () => {
    const child = await addChild(ALICE, "Léa", "lavender");
    expect(child).toMatchObject({ family_id: aliceFamily, first_name: "Léa", color: "lavender" });
    expect(await visibleChildren(ALICE)).toEqual(["Léa"]);
    expect(await visibleChildren(BOB)).toEqual(["Léa"]);
  });

  it("hides children from other families, parents without a family and visitors", async () => {
    await addChild(ALICE, "Léa");
    await addChild(CAROL, "Tom");
    expect(await visibleChildren(CAROL)).toEqual(["Tom"]);
    expect(await visibleChildren(DAVE)).toEqual([]);
    await expect(visibleChildren(null)).rejects.toThrow(/permission denied/);
  });

  it("refuses to add a child to another family", async () => {
    await expect(
      as(db, ALICE, (tx) =>
        tx.query("insert into children (family_id, first_name, color) values ($1, 'Tom', 'mint')", [
          carolFamily,
        ]),
      ),
    ).rejects.toThrow(/row-level security/);
    expect(await visibleChildren(CAROL)).toEqual([]);
  });

  it("refuses a child from a parent without a family", async () => {
    await expect(addChild(DAVE, "Tom")).rejects.toThrow(/null value|row-level security/);
  });

  it.each([
    ["an empty first name", ""],
    ["a first name with outer spaces", " Léa "],
    ["a first name over 30 characters", "a".repeat(31)],
  ])("refuses %s", async (_, firstName) => {
    await expect(addChild(ALICE, firstName)).rejects.toThrow(/check constraint/);
  });

  it.each([
    ["rename a child", "update children set first_name = 'Zoé'"],
    ["change a child's color", "update children set color = 'coral'"],
    ["delete a child", "delete from children"],
  ])("does not let a parent %s", async (_, sql) => {
    await addChild(ALICE, "Léa");
    await expect(as(db, ALICE, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    expect(await visibleChildren(ALICE)).toEqual(["Léa"]);
  });

  it("does not let a visitor add a child", async () => {
    await expect(
      as(db, null, (tx) =>
        tx.query("insert into children (family_id, first_name, color) values ($1, 'Tom', 'mint')", [
          aliceFamily,
        ]),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});
