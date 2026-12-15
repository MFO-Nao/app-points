import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";
const DAVE = "00000000-0000-4000-8000-00000000000d";

type Family = { id: string; code: string };

let db: PGlite;

async function createFamily(userId: string): Promise<Family> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Family>("select id, code from public.create_family()");
    return rows[0];
  });
}

async function joinFamily(userId: string, code: string): Promise<Family> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Family>("select id, code from public.join_family($1)", [code]);
    return rows[0];
  });
}

async function visibleFamilies(userId: string | null): Promise<Family[]> {
  return as(
    db,
    userId,
    async (tx) => (await tx.query<Family>("select id, code from families")).rows,
  );
}

async function visibleMembers(userId: string): Promise<string[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ user_id: string }>(
      "select user_id from family_members order by user_id",
    );
    return rows.map((row) => row.user_id);
  });
}

describe.each(GRANT_MODES)("on a Supabase project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL, DAVE]) await createUser(db, user);
  });

  describe("create_family", () => {
    it("gives a 6-character code without look-alike characters and makes the caller a parent", async () => {
      const family = await createFamily(ALICE);
      expect(family.code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
      expect(await visibleFamilies(ALICE)).toEqual([family]);
      expect(await visibleMembers(ALICE)).toEqual([ALICE]);
    });

    it("refuses a parent who already has a family", async () => {
      await createFamily(ALICE);
      await expect(createFamily(ALICE)).rejects.toThrow("already_in_family");
    });

    it("refuses a visitor who is not signed in", async () => {
      await expect(as(db, null, (tx) => tx.query("select public.create_family()"))).rejects.toThrow(
        /permission denied/,
      );
    });
  });

  describe("join_family", () => {
    it("lets the second parent join with the code, in any case and with spaces", async () => {
      const family = await createFamily(ALICE);
      const typed = `${family.code.slice(0, 3).toLowerCase()} ${family.code.slice(3)}`;
      expect(await joinFamily(BOB, typed)).toEqual(family);
      expect(await visibleFamilies(BOB)).toEqual([family]);
      expect(await visibleMembers(BOB)).toEqual([ALICE, BOB]);
    });

    it("is harmless when a parent joins their own family again", async () => {
      const family = await createFamily(ALICE);
      expect(await joinFamily(ALICE, family.code)).toEqual(family);
      expect(await visibleMembers(ALICE)).toEqual([ALICE]);
    });

    it("answers an unknown code with no family (US-29: raising would undo the count of attempts)", async () => {
      expect(await joinFamily(BOB, "ZZZZZZ")).toEqual({ id: null, code: null });
      expect(await visibleFamilies(BOB)).toEqual([]);
    });

    it("refuses a third parent", async () => {
      const family = await createFamily(ALICE);
      await joinFamily(BOB, family.code);
      await expect(joinFamily(CAROL, family.code)).rejects.toThrow("family_full");
    });

    it("refuses a parent who already belongs to another family", async () => {
      const family = await createFamily(ALICE);
      await createFamily(CAROL);
      await expect(joinFamily(CAROL, family.code)).rejects.toThrow("already_in_family");
    });
  });

  describe("row level security", () => {
    it("hides other families and their members", async () => {
      const aliceFamily = await createFamily(ALICE);
      await joinFamily(BOB, aliceFamily.code);
      const carolFamily = await createFamily(CAROL);

      expect(await visibleFamilies(ALICE)).toEqual([aliceFamily]);
      expect(await visibleFamilies(CAROL)).toEqual([carolFamily]);
      expect(await visibleMembers(CAROL)).toEqual([CAROL]);
    });

    it("shows nothing to a parent without a family, nor to a visitor", async () => {
      await createFamily(ALICE);
      expect(await visibleFamilies(DAVE)).toEqual([]);
      expect(await visibleMembers(DAVE)).toEqual([]);
      await expect(visibleFamilies(null)).rejects.toThrow(/permission denied/);
    });

    it.each([
      ["create a family directly", "insert into families (code) values ('ABCDEF')"],
      ["rename a family code", "update families set code = 'ABCDEF'"],
      ["delete a family", "delete from families"],
      [
        "add themselves to a family directly",
        `insert into family_members (user_id, family_id) select '${DAVE}', id from families`,
      ],
      ["move to another family", "update family_members set family_id = family_id"],
      ["remove a parent", "delete from family_members"],
    ])("does not let a parent %s", async (_, sql) => {
      await createFamily(ALICE);
      await expect(as(db, DAVE, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    });
  });
});
