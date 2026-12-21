import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { SPECIES } from "../../src/config/game";
import { as, createDatabase, createUser, GRANT_MODES, migrate } from "./supabaseHarness";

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
    ["change a child's egg", "update children set species = 'fawn'"],
    ["delete a child", "delete from children"],
  ])("does not let a parent %s", async (_, sql) => {
    await addChild(ALICE, "Léa");
    await expect(as(db, ALICE, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    expect(await visibleChildren(ALICE)).toEqual(["Léa"]);
  });

  describe("species", () => {
    const DEFAULT = "dragon";

    async function choose(userId: string, species: string) {
      return as(db, userId, async (tx) => {
        const { rows } = await tx.query<{ species: string }>(
          "insert into children (first_name, color, species) values ('Léa', 'mint', $1) returning species",
          [species],
        );
        return rows[0].species;
      });
    }

    it("keeps the egg chosen, seen by both parents", async () => {
      for (const { id } of SPECIES) expect(await choose(ALICE, id)).toBe(id);
      const seen = await as(db, BOB, (tx) =>
        tx.query<{ species: string }>("select species from children"),
      );
      expect(seen.rows.map((row) => row.species).sort()).toEqual(
        SPECIES.map(({ id }) => id).sort(),
      );
    });

    it("gives a species of the game to a child added without one", async () => {
      await addChild(ALICE, "Léa");
      const { rows } = await db.query<{ species: string }>("select species from children");
      expect(rows).toEqual([{ species: DEFAULT }]);
      expect(SPECIES.map(({ id }) => id)).toContain(DEFAULT);
    });

    it.each(["", "Dragon!", "two words"])(
      "refuses %j, which is not a plain id",
      async (species) => {
        await expect(choose(ALICE, species)).rejects.toThrow(/check constraint/);
      },
    );

    it("gives one to the children already there, who keep their points and outfit", async () => {
      const isNew = (file: string) => file.endsWith("_children_species.sql");
      db = await createDatabase(mode, (file) => !isNew(file));
      await createUser(db, ALICE);
      await createFamily(ALICE);
      const lea = await addChild(ALICE, "Léa", "coral");
      await as(db, ALICE, async (tx) => {
        await tx.query("update children set accessories = '{bow}' where id = $1", [lea.id]);
        await tx.query(
          "insert into point_events (child_id, category_id, points) values ($1, 'heart', 10)",
          [lea.id],
        );
      });

      await migrate(db, isNew);

      const { rows } = await as(db, ALICE, (tx) =>
        tx.query(
          "select first_name, color, accessories, species, total from children join child_points on child_id = id",
        ),
      );
      expect(rows).toEqual([
        {
          first_name: "Léa",
          color: "coral",
          accessories: ["bow"],
          species: DEFAULT,
          total: 10,
        },
      ]);
    });
  });

  describe("outfit", () => {
    async function dress(userId: string | null, childId: string, accessories: (string | null)[]) {
      return as(db, userId, async (tx) => {
        const result = await tx.query("update children set accessories = $1 where id = $2", [
          accessories,
          childId,
        ]);
        return result.affectedRows ?? 0;
      });
    }

    async function outfit(childId: string): Promise<string[]> {
      const { rows } = await db.query<{ accessories: string[] }>(
        "select accessories from children where id = $1",
        [childId],
      );
      return rows[0].accessories;
    }

    it("starts empty, and either parent of the family can change it", async () => {
      const lea = await addChild(ALICE, "Léa");
      expect(await outfit(lea.id)).toEqual([]);
      expect(await dress(ALICE, lea.id, ["bow", "beanie"])).toBe(1);
      expect(await outfit(lea.id)).toEqual(["bow", "beanie"]);
      expect(await dress(BOB, lea.id, [])).toBe(1);
      expect(await outfit(lea.id)).toEqual([]);
    });

    it("leaves other families' children alone, and refuses visitors", async () => {
      const tom = await addChild(CAROL, "Tom");
      expect(await dress(ALICE, tom.id, ["bow"])).toBe(0);
      expect(await dress(DAVE, tom.id, ["bow"])).toBe(0);
      await expect(dress(null, tom.id, ["bow"])).rejects.toThrow(/permission denied/);
      expect(await outfit(tom.id)).toEqual([]);
    });

    it.each([
      ["an id that is not a plain id", ["Bow!"]],
      ["an empty id", [""]],
      ["a missing id", [null]],
      ["a list too long", Array.from({ length: 21 }, () => "bow")],
    ])("refuses %s", async (_, accessories) => {
      const lea = await addChild(ALICE, "Léa");
      await expect(dress(ALICE, lea.id, accessories)).rejects.toThrow(/check constraint/);
    });

    it("does not let a parent move a child to another family", async () => {
      const lea = await addChild(ALICE, "Léa");
      await expect(
        as(db, ALICE, (tx) =>
          tx.query("update children set family_id = $1 where id = $2", [carolFamily, lea.id]),
        ),
      ).rejects.toThrow(/permission denied/);
    });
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

describe("realtime", () => {
  it("sends a new child to the other parent's phone", async () => {
    db = await createDatabase("closed");
    const { rows } = await db.query(
      "select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'children'",
    );
    expect(rows).toHaveLength(1);
  });
});
