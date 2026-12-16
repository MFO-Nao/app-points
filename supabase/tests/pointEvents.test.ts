import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { UNDO_WINDOW_MINUTES } from "../../src/config/game";
import { REASON_MAX_LENGTH } from "../../src/domain/gift";
import { as, createDatabase, createUser, GRANT_MODES, migrate } from "./supabaseHarness";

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

  describe("reason", () => {
    async function giveFreely(userId: string | null, points: number, reason: string | null) {
      return as(db, userId, async (tx) => {
        const { rows } = await tx.query(
          `insert into point_events (child_id, points, reason) values ($1, $2, $3)
           returning category_id, points, reason`,
          [lea, points, reason],
        );
        return rows[0];
      });
    }

    const reasonsSeenBy = (userId: string | null) =>
      as(db, userId, async (tx) => {
        const { rows } = await tx.query<{ reason: string | null }>(
          "select reason from point_events order by reason",
        );
        return rows.map(({ reason }) => reason);
      });

    it("is kept with the points, seen by both parents and nobody else", async () => {
      expect(await giveFreely(ALICE, 17, "A mis la table")).toEqual({
        category_id: "free",
        points: 17,
        reason: "A mis la table",
      });
      expect(await reasonsSeenBy(BOB)).toEqual(["A mis la table"]);
      expect(await reasonsSeenBy(CAROL)).toEqual([]);
      await expect(reasonsSeenBy(null)).rejects.toThrow(/permission denied/);
    });

    it("takes up to the same length as the app", async () => {
      const longest = "é".repeat(REASON_MAX_LENGTH);
      expect(await giveFreely(ALICE, 1, longest)).toMatchObject({ reason: longest });
      await expect(giveFreely(ALICE, 1, `${longest}é`)).rejects.toThrow(/check constraint/);
    });

    it.each([
      ["no reason", 10, null],
      ["an empty reason", 10, ""],
      ["outer spaces", 10, " A mis la table "],
      ["zero points", 0, "A mis la table"],
      ["negative points", -5, "A mis la table"],
    ])("refuses %s", async (_, points, reason) => {
      await expect(giveFreely(ALICE, points, reason)).rejects.toThrow(/check constraint/);
    });

    it.each([0.5, 2.5])("refuses %s points, sent as JSON like the app does", async (points) => {
      // The API reads the values from JSON with the types of the table.
      await expect(
        as(db, ALICE, (tx) =>
          tx.query(
            `insert into point_events (child_id, points, reason)
             select child_id, points, reason
             from json_populate_record(null::point_events, $1::json)`,
            [JSON.stringify({ child_id: lea, points, reason: "A mis la table" })],
          ),
        ),
      ).rejects.toThrow(/invalid input syntax for type integer/);
    });

    it("cannot be rewritten", async () => {
      await giveFreely(ALICE, 10, "A mis la table");
      await expect(
        as(db, ALICE, (tx) => tx.query("update point_events set reason = 'Autre chose'")),
      ).rejects.toThrow(/permission denied/);
    });

    it("is not asked from a phone still giving points by category", async () => {
      await give(ALICE, lea, 10, "heart");
      expect(await reasonsSeenBy(BOB)).toEqual([null]);
    });

    it("leaves the points already given as they were", async () => {
      const isNew = (file: string) => file.endsWith("_point_events_reason.sql");
      // The database as it was just before: the migrations that came later rely on the reason.
      const reasonFile = "20261212121445_point_events_reason.sql";
      db = await createDatabase(mode, (file) => file.split("/").pop()! < reasonFile);
      await createUser(db, ALICE);
      await createFamily(ALICE);
      const child = await addChild(ALICE, "Léa");
      const before = await give(ALICE, child, 10, "heart");

      await migrate(db, isNew);

      const { rows } = await as(db, ALICE, (tx) =>
        tx.query(
          "select family_id, child_id, category_id, points, given_by, reason from point_events",
        ),
      );
      expect(rows).toEqual([{ ...before, reason: null }]);
    });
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
    expect(rows.map((row) => row.tablename)).toContain("point_events");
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
