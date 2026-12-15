import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_POINTS_PER_GIFT } from "../../src/config/game";
import { as, createDatabase, createUser, GRANT_MODES, migrate } from "./supabaseHarness";

// US-29: the database refuses abnormal use. The limits below are technical safety nets, written in
// the migration, not game values.
const WRONG_CODES_PER_HOUR = 10;
const CHILDREN_PER_FAMILY = 20;
const POINTS_PER_GIFT_CAP = 1000;

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const MALLORY = "00000000-0000-4000-8000-00000000000e";

type Family = { id: string | null; code: string | null };

let db: PGlite;
let family: { id: string; code: string };

async function createFamily(userId: string) {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string; code: string }>(
      "select id, code from public.create_family()",
    );
    return rows[0];
  });
}

async function joinFamily(userId: string, code: string): Promise<Family> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Family>("select id, code from public.join_family($1)", [code]);
    return rows[0];
  });
}

/** A code that no family has: the alphabet has no 0, O, 1, I or L. */
const unknownCode = (code: string) => (code === "ZZZZZZ" ? "YYYYYY" : "ZZZZZZ");

async function failWrongCodes(userId: string, count: number) {
  for (let i = 0; i < count; i++) await joinFamily(userId, unknownCode(family.code));
}

async function failures(userId: string): Promise<number> {
  const { rows } = await db.query<{ count: number }>(
    "select count(*)::integer as count from public.family_join_failures where user_id = $1",
    [userId],
  );
  return rows[0].count;
}

async function addChild(userId: string, firstName: string) {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      "insert into children (first_name, color) values ($1, 'mint') returning id",
      [firstName],
    );
    return rows[0].id;
  });
}

async function give(userId: string, childId: string, points: number) {
  return as(db, userId, (tx) =>
    tx.query("insert into point_events (child_id, points, reason) values ($1, $2, 'Merci')", [
      childId,
      points,
    ]),
  );
}

describe.each(GRANT_MODES)("on a Supabase project with %s default grants", (mode) => {
  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, MALLORY]) await createUser(db, user);
    family = await createFamily(ALICE);
  });

  describe("joining a family", () => {
    it("answers an unknown code with no family, and counts it", async () => {
      expect(await joinFamily(MALLORY, unknownCode(family.code))).toEqual({ id: null, code: null });
      expect(await failures(MALLORY)).toBe(1);
    });

    it(`refuses an account after ${WRONG_CODES_PER_HOUR} wrong codes in an hour, even with the right one`, async () => {
      await failWrongCodes(MALLORY, WRONG_CODES_PER_HOUR - 1);
      // One more try is still allowed.
      await joinFamily(MALLORY, unknownCode(family.code));

      await expect(joinFamily(MALLORY, unknownCode(family.code))).rejects.toThrow(
        "too_many_attempts",
      );
      await expect(joinFamily(MALLORY, family.code)).rejects.toThrow("too_many_attempts");
      // Refused attempts are not counted again.
      expect(await failures(MALLORY)).toBe(WRONG_CODES_PER_HOUR);
    });

    it("lets the account try again once the hour is over", async () => {
      await failWrongCodes(MALLORY, WRONG_CODES_PER_HOUR);
      await db.query(
        "update public.family_join_failures set failed_at = now() - interval '61 minutes'",
      );
      expect(await joinFamily(MALLORY, family.code)).toEqual(family);
    });

    it("does not count the right code, a full family nor a parent already in one", async () => {
      await failWrongCodes(BOB, WRONG_CODES_PER_HOUR - 1);
      expect(await joinFamily(BOB, family.code)).toEqual(family);
      expect(await joinFamily(BOB, family.code)).toEqual(family);
      await expect(joinFamily(MALLORY, family.code)).rejects.toThrow("family_full");
      expect(await failures(BOB)).toBe(WRONG_CODES_PER_HOUR - 1);
      expect(await failures(MALLORY)).toBe(0);
    });

    it("counts per account: another account is not slowed down", async () => {
      await failWrongCodes(MALLORY, WRONG_CODES_PER_HOUR);
      expect(await joinFamily(BOB, family.code)).toEqual(family);
    });

    it("forgets attempts older than a day", async () => {
      await failWrongCodes(MALLORY, 2);
      await db.query(
        "update public.family_join_failures set failed_at = now() - interval '25 hours'",
      );
      await failWrongCodes(BOB, 1);
      expect(await failures(MALLORY)).toBe(0);
      expect(await failures(BOB)).toBe(1);
    });

    it("deletes the attempts of a deleted account", async () => {
      await failWrongCodes(MALLORY, 3);
      await as(db, MALLORY, (tx) => tx.query("select public.delete_account()"));
      expect(await failures(MALLORY)).toBe(0);
    });

    it.each([
      ["read the attempts", "select * from family_join_failures"],
      ["add an attempt", `insert into family_join_failures (user_id) values ('${MALLORY}')`],
      ["clear their attempts", "delete from family_join_failures"],
    ])("does not let a parent %s", async (_, sql) => {
      await expect(as(db, MALLORY, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    });
  });

  describe("children", () => {
    it(`accepts ${CHILDREN_PER_FAMILY} children in a family, not one more`, async () => {
      await joinFamily(BOB, family.code);
      for (let i = 0; i < CHILDREN_PER_FAMILY; i++) {
        await addChild(i % 2 ? ALICE : BOB, `Enfant ${i + 1}`);
      }
      await expect(addChild(BOB, "Un de trop")).rejects.toThrow("too_many_children");
      // Another family is not limited by this one.
      const other = await createFamily(MALLORY);
      expect(other.id).not.toBe(family.id);
      await expect(addChild(MALLORY, "Léa")).resolves.toBeTruthy();
    });
  });

  describe("points", () => {
    it("accepts the most points the game allows in a gift", async () => {
      expect(MAX_POINTS_PER_GIFT).toBeLessThan(POINTS_PER_GIFT_CAP);
      const child = await addChild(ALICE, "Léa");
      await expect(give(ALICE, child, MAX_POINTS_PER_GIFT)).resolves.toBeTruthy();
      await expect(give(ALICE, child, POINTS_PER_GIFT_CAP)).resolves.toBeTruthy();
    });

    it(`refuses a gift above ${POINTS_PER_GIFT_CAP} points`, async () => {
      const child = await addChild(ALICE, "Léa");
      await expect(give(ALICE, child, POINTS_PER_GIFT_CAP + 1)).rejects.toThrow(
        /point_events_points_cap/,
      );
    });
  });
});

describe("the migration on an existing project", () => {
  it("keeps the families, children and points already there", async () => {
    db = await createDatabase("closed", (file) => !file.includes("abuse_limits"));
    await createUser(db, ALICE);
    family = await createFamily(ALICE);
    const child = await addChild(ALICE, "Léa");
    await give(ALICE, child, MAX_POINTS_PER_GIFT);

    await migrate(db, (file) => file.includes("abuse_limits"));

    const { rows } = await as(db, ALICE, (tx) =>
      tx.query<{ total: number }>("select total from child_points where child_id = $1", [child]),
    );
    expect(rows).toEqual([{ total: MAX_POINTS_PER_GIFT }]);
  });
});
