import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { UNDO_WINDOW_MINUTES } from "../../src/config/game";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";
const DAVE = "00000000-0000-4000-8000-00000000000d";

type PointEvent = {
  family_id: string;
  child_id: string;
  category_id: string;
  points: number;
  given_by: string | null;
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

async function give(
  userId: string | null,
  childId: string,
  points = 10,
  categoryId = "tidy-room",
): Promise<PointEvent> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<PointEvent>(
      `insert into point_events (child_id, category_id, points) values ($1, $2, $3)
       returning family_id, child_id, category_id, points, given_by`,
      [childId, categoryId, points],
    );
    return rows[0];
  });
}

async function visiblePoints(userId: string | null): Promise<number[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ points: number }>(
      "select points from point_events order by points",
    );
    return rows.map((row) => row.points);
  });
}

describe.each(GRANT_MODES)("on a Supabase project with %s default grants", (mode) => {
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

  it("records the category, the points and the parent, seen by both parents", async () => {
    const event = await give(BOB, lea, 10, "first-time-listening");
    expect(event).toEqual({
      family_id: aliceFamily,
      child_id: lea,
      category_id: "first-time-listening",
      points: 10,
      given_by: BOB,
    });
    expect(await visiblePoints(ALICE)).toEqual([10]);
    expect(await visiblePoints(BOB)).toEqual([10]);
  });

  it("hides points from other families, parents without a family and visitors", async () => {
    await give(ALICE, lea, 10);
    await give(CAROL, tom, 20);
    expect(await visiblePoints(CAROL)).toEqual([20]);
    expect(await visiblePoints(DAVE)).toEqual([]);
    await expect(visiblePoints(null)).rejects.toThrow(/permission denied/);
  });

  it("refuses points for a child of another family", async () => {
    await expect(give(ALICE, tom)).rejects.toThrow(/foreign key/);
    expect(await visiblePoints(CAROL)).toEqual([]);
  });

  it("refuses points from a parent without a family", async () => {
    await expect(give(DAVE, lea)).rejects.toThrow(/null value|row-level security/);
  });

  it.each([
    ["the family", "family_id", () => aliceFamily],
    ["the parent", "given_by", () => BOB],
    ["the time", "given_at", () => "2020-01-01T00:00:00Z"],
  ])("does not let the app choose %s", async (_, column, value) => {
    await expect(
      as(db, ALICE, (tx) =>
        tx.query(
          `insert into point_events (child_id, category_id, points, ${column}) values ($1, 'heart', 10, $2)`,
          [lea, value()],
        ),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it.each([
    ["zero points", 0, "heart"],
    ["negative points", -10, "heart"],
    ["a malformed category", 10, "Heart!"],
  ])("refuses %s", async (_, points, categoryId) => {
    await expect(give(ALICE, lea, points, categoryId)).rejects.toThrow(/check constraint/);
  });

  it("does not let a parent change the points", async () => {
    await give(ALICE, lea, 10);
    await expect(
      as(db, ALICE, (tx) => tx.query("update point_events set points = 100")),
    ).rejects.toThrow(/permission denied/);
    expect(await visiblePoints(ALICE)).toEqual([10]);
  });

  describe("undo", () => {
    async function giveId(userId: string, childId: string, points = 10): Promise<string> {
      return as(db, userId, async (tx) => {
        const { rows } = await tx.query<{ id: string }>(
          "insert into point_events (child_id, category_id, points) values ($1, 'heart', $2) returning id",
          [childId, points],
        );
        return rows[0].id;
      });
    }

    async function undo(userId: string | null, id: string): Promise<number> {
      return as(db, userId, async (tx) => {
        const result = await tx.query("delete from point_events where id = $1", [id]);
        return result.affectedRows ?? 0;
      });
    }

    /** Moves a point back in time, as the owner of the database (no row level security). */
    async function age(id: string, interval: string) {
      await db.query(
        `update point_events set given_at = now() - interval '${interval}' where id = $1`,
        [id],
      );
    }

    it("lets a parent undo their own point within 5 minutes", async () => {
      const id = await giveId(ALICE, lea, 10);
      await giveId(ALICE, lea, 20);
      await age(id, "4 minutes 50 seconds");
      expect(await undo(ALICE, id)).toBe(1);
      expect(await visiblePoints(BOB)).toEqual([20]);
    });

    it("refuses after 5 minutes", async () => {
      const id = await giveId(ALICE, lea);
      await age(id, "5 minutes 1 second");
      expect(await undo(ALICE, id)).toBe(0);
      expect(await visiblePoints(ALICE)).toEqual([10]);
    });

    it("refuses to undo the other parent's point", async () => {
      const id = await giveId(BOB, lea);
      expect(await undo(ALICE, id)).toBe(0);
      expect(await visiblePoints(ALICE)).toEqual([10]);
    });

    it("refuses to undo another family's point, and refuses visitors", async () => {
      const id = await giveId(CAROL, tom);
      expect(await undo(ALICE, id)).toBe(0);
      await expect(undo(null, id)).rejects.toThrow(/permission denied/);
      expect(await visiblePoints(CAROL)).toEqual([10]);
    });
  });

  it("does not let a visitor give points", async () => {
    await expect(give(null, lea)).rejects.toThrow(/permission denied/);
  });
});

describe.each(GRANT_MODES)("child totals on a project with %s default grants", (mode) => {
  async function totals(userId: string | null): Promise<Record<string, number>> {
    return as(db, userId, async (tx) => {
      const { rows } = await tx.query<{ child_id: string; total: number }>(
        "select child_id, total from child_points",
      );
      return Object.fromEntries(rows.map((row) => [row.child_id, row.total]));
    });
  }

  beforeEach(async () => {
    db = await createDatabase(mode);
    for (const user of [ALICE, BOB, CAROL]) await createUser(db, user);
    const family = await createFamily(ALICE);
    await as(db, BOB, (tx) => tx.query("select public.join_family($1)", [family.code]));
    await createFamily(CAROL);
    lea = await addChild(ALICE, "Léa");
    tom = await addChild(CAROL, "Tom");
  });

  it("sums each child's points for the parents of the family only", async () => {
    await give(ALICE, lea, 10);
    await give(BOB, lea, 20);
    await give(CAROL, tom, 5);
    expect(await totals(BOB)).toEqual({ [lea]: 30 });
    expect(await totals(CAROL)).toEqual({ [tom]: 5 });
  });

  it("is closed to visitors", async () => {
    await expect(totals(null)).rejects.toThrow(/permission denied/);
  });
});

describe("realtime", () => {
  it("sends the points given to the other parent's phone", async () => {
    db = await createDatabase("closed");
    const { rows } = await db.query<{ tablename: string }>(
      "select tablename from pg_publication_tables where pubname = 'supabase_realtime'",
    );
    expect(rows.map((row) => row.tablename)).toEqual(["point_events"]);
  });
});

describe("undo window", () => {
  it("is the same in the database as in the game config", () => {
    const migration = readFileSync(
      join(import.meta.dirname, "..", "migrations", "20261209153352_point_events_undo.sql"),
      "utf8",
    );
    expect(migration).toContain(`interval '${UNDO_WINDOW_MINUTES} minutes'`);
  });
});
