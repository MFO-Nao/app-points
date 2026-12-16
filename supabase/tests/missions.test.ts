import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_POINTS_PER_GIFT,
  MAX_RUNNING_MISSIONS,
  MISSION_DURATIONS_MINUTES,
} from "../../src/config/game";
import { REASON_MAX_LENGTH } from "../../src/domain/gift";
import { as, createDatabase, createUser, GRANT_MODES } from "./supabaseHarness";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const CAROL = "00000000-0000-4000-8000-00000000000c";
const DAVE = "00000000-0000-4000-8000-00000000000d";

/** Missions a child may have running at once, a safety net of the database (not a game value). */
const MISSIONS_RUNNING_CAP = 20;

type Mission = {
  family_id: string;
  child_id: string;
  title: string;
  points: number;
  duration_minutes: number;
  created_by: string | null;
  /** Minutes between the start and the end, as the database computed them. */
  minutes: number;
  /** Whether the database started the mission now. */
  started_now: boolean;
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

async function launch(
  userId: string | null,
  childId: string,
  { title = "Ranger ta chambre", points = 20, minutes = 60 } = {},
): Promise<Mission & { id: string }> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Mission & { id: string }>(
      `insert into missions (child_id, title, points, duration_minutes) values ($1, $2, $3, $4)
       returning id, family_id, child_id, title, points, duration_minutes, created_by,
         extract(epoch from ends_at - created_at)::integer / 60 as minutes,
         created_at = now() as started_now`,
      [childId, title, points, minutes],
    );
    return rows[0];
  });
}

async function visibleTitles(userId: string | null): Promise<string[]> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ title: string }>("select title from missions order by title");
    return rows.map((row) => row.title);
  });
}

async function withdraw(userId: string, id: string): Promise<number> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query("delete from missions where id = $1 returning id", [id]);
    return rows.length;
  });
}

describe.each(GRANT_MODES)("missions on a Supabase project with %s default grants", (mode) => {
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

  it("records the mission, the family, the parent, and ends it after its duration", async () => {
    const mission = await launch(BOB, lea, { minutes: 90 });
    expect(mission).toMatchObject({
      family_id: aliceFamily,
      child_id: lea,
      title: "Ranger ta chambre",
      points: 20,
      duration_minutes: 90,
      created_by: BOB,
      minutes: 90,
      started_now: true,
    });
    expect(await visibleTitles(ALICE)).toEqual(["Ranger ta chambre"]);
  });

  it("hides missions from other families, parents without a family and visitors", async () => {
    await launch(ALICE, lea, { title: "Lire" });
    await launch(CAROL, tom, { title: "Arroser" });
    expect(await visibleTitles(BOB)).toEqual(["Lire"]);
    expect(await visibleTitles(CAROL)).toEqual(["Arroser"]);
    expect(await visibleTitles(DAVE)).toEqual([]);
    await expect(visibleTitles(null)).rejects.toThrow(/permission denied/);
  });

  it("refuses a mission for a child of another family, or from a parent without one", async () => {
    await expect(launch(ALICE, tom)).rejects.toThrow(/foreign key/);
    await expect(launch(DAVE, lea)).rejects.toThrow(/null value|row-level security/);
    await expect(launch(null, lea)).rejects.toThrow(/permission denied/);
  });

  it.each([
    ["an empty title", { title: "" }],
    ["spaces around the title", { title: " Lire " }],
    ["a title too long", { title: "a".repeat(REASON_MAX_LENGTH + 1) }],
    ["no points", { points: 0 }],
    ["negative points", { points: -5 }],
    ["more than 1,000 points", { points: 1001 }],
    ["no time", { minutes: 0 }],
    ["more than 31 days", { minutes: 31 * 24 * 60 + 1 }],
  ])("refuses %s", async (_, values) => {
    await expect(launch(ALICE, lea, values)).rejects.toThrow(/check constraint/);
  });

  it("accepts the longest title, 1,000 points and 31 days", async () => {
    const mission = await launch(ALICE, lea, {
      title: "a".repeat(REASON_MAX_LENGTH),
      points: 1000,
      minutes: 31 * 24 * 60,
    });
    expect(mission.points).toBe(1000);
  });

  it.each([
    ["the family", "family_id", () => aliceFamily],
    ["the parent", "created_by", () => BOB],
    ["the start", "created_at", () => "2020-01-01T00:00:00Z"],
    ["the end", "ends_at", () => "2020-01-01T00:00:00Z"],
  ])("does not let the app choose %s", async (_, column, value) => {
    await expect(
      as(db, ALICE, (tx) =>
        tx.query(
          `insert into missions (child_id, title, points, duration_minutes, ${column})
           values ($1, 'Lire', 10, 30, $2)`,
          [lea, value()],
        ),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("never rewrites a mission", async () => {
    const { id } = await launch(ALICE, lea);
    await expect(
      as(db, ALICE, (tx) => tx.query("update missions set points = 1000 where id = $1", [id])),
    ).rejects.toThrow(/permission denied/);
  });

  it("lets either parent withdraw a mission, never another family", async () => {
    const first = await launch(ALICE, lea, { title: "Lire" });
    const second = await launch(ALICE, lea, { title: "Arroser" });
    expect(await withdraw(CAROL, first.id)).toBe(0);
    expect(await withdraw(BOB, first.id)).toBe(1);
    expect(await withdraw(ALICE, second.id)).toBe(1);
    expect(await visibleTitles(ALICE)).toEqual([]);
  });

  it(`caps the missions running for a child at ${MISSIONS_RUNNING_CAP}`, async () => {
    for (let i = 0; i < MISSIONS_RUNNING_CAP; i++)
      await launch(ALICE, lea, { title: `Mission ${i}` });
    await expect(launch(BOB, lea)).rejects.toThrow(/too_many_missions/);
    // Another child, or the same once one has ended, has room again.
    await launch(ALICE, await addChild(ALICE, "Noé"));
    await db.query(
      "update missions set created_at = now() - interval '2 minutes', ends_at = now() - interval '1 minute' where title = $1",
      ["Mission 0"],
    );
    await launch(BOB, lea, { title: "Encore une" });
  });

  it("erases a child's missions with the child, when the game starts over", async () => {
    await launch(ALICE, lea);
    await as(db, BOB, (tx) => tx.query("select public.reset_family()"));
    expect(await visibleTitles(ALICE)).toEqual([]);
  });

  it("erases the missions with the family, when its last parent deletes their account", async () => {
    await launch(ALICE, lea);
    await as(db, ALICE, (tx) => tx.query("select public.delete_account()"));
    // The other parent still sees the mission, without the parent who launched it.
    expect(await visibleTitles(BOB)).toHaveLength(1);
    await as(db, BOB, (tx) => tx.query("select public.delete_account()"));
    const { rows } = await db.query("select 1 from public.missions");
    expect(rows).toEqual([]);
  });

  it("accepts every mission the game offers", async () => {
    expect(MAX_RUNNING_MISSIONS).toBeLessThanOrEqual(MISSIONS_RUNNING_CAP);
    for (const minutes of MISSION_DURATIONS_MINUTES) {
      await launch(ALICE, lea, { minutes, points: MAX_POINTS_PER_GIFT });
    }
  });

  it("is announced to the parents by Realtime", async () => {
    const { rows } = await db.query(
      "select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'missions'",
    );
    expect(rows).toHaveLength(1);
  });
});

type Reward = {
  family_id: string;
  child_id: string;
  category_id: string;
  reason: string;
  points: number;
  given_by: string;
  mission_id: string;
};

async function complete(userId: string | null, missionId: string): Promise<Reward> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Reward>("select * from public.complete_mission($1)", [
      missionId,
    ]);
    return rows[0];
  });
}

async function total(userId: string): Promise<number> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<{ total: number }>("select total from child_points");
    return Number(rows[0]?.total ?? 0);
  });
}

/** Ends a mission now, as if its time had passed. */
async function endNow(id: string) {
  await db.query(
    "update missions set created_at = now() - interval '2 minutes', ends_at = now() - interval '1 minute' where id = $1",
    [id],
  );
}

describe.each(GRANT_MODES)("completing a mission with %s default grants", (mode) => {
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

  it("gives the promised points, as a line of the history in the parent's name", async () => {
    const mission = await launch(ALICE, lea, { title: "Lire", points: 35 });
    expect(await complete(BOB, mission.id)).toMatchObject({
      family_id: aliceFamily,
      child_id: lea,
      category_id: "mission",
      reason: "Lire",
      points: 35,
      given_by: BOB,
      mission_id: mission.id,
    });
    expect(await total(ALICE)).toBe(35);
  });

  it("rewards a mission once, however many times it is touched", async () => {
    const mission = await launch(ALICE, lea);
    await complete(ALICE, mission.id);
    await expect(complete(BOB, mission.id)).rejects.toThrow(/mission_done/);
    expect(await total(ALICE)).toBe(mission.points);
    // Not even by sending the mission with points of one's own.
    await expect(
      as(db, ALICE, (tx) =>
        tx.query(
          "insert into point_events (child_id, points, reason, mission_id) values ($1, 5, 'x', $2)",
          [lea, mission.id],
        ),
      ),
    ).rejects.toThrow(/permission denied|mission_id/);
  });

  it("refuses a mission whose time is over, withdrawn, or of another family", async () => {
    const over = await launch(ALICE, lea, { title: "Trop tard" });
    await endNow(over.id);
    await expect(complete(ALICE, over.id)).rejects.toThrow(/mission_expired/);
    const withdrawn = await launch(ALICE, lea, { title: "Retirée" });
    await withdraw(BOB, withdrawn.id);
    await expect(complete(ALICE, withdrawn.id)).rejects.toThrow(/mission_gone/);
    const theirs = await launch(CAROL, tom);
    await expect(complete(ALICE, theirs.id)).rejects.toThrow(/mission_gone/);
    await expect(complete(DAVE, theirs.id)).rejects.toThrow(/mission_gone/);
    await expect(complete(null, theirs.id)).rejects.toThrow(/permission denied|not_authenticated/);
    expect(await total(ALICE)).toBe(0);
  });

  it("puts the mission back when its points are undone, and lets it be done again", async () => {
    const mission = await launch(ALICE, lea);
    const reward = await as(db, ALICE, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "select id from public.complete_mission($1)",
        [mission.id],
      );
      return rows[0];
    });
    await as(db, ALICE, (tx) => tx.query("delete from point_events where id = $1", [reward.id]));
    expect(await total(ALICE)).toBe(0);
    await complete(ALICE, mission.id);
    expect(await total(ALICE)).toBe(mission.points);
  });

  it("keeps the points when the mission goes", async () => {
    const mission = await launch(ALICE, lea, { title: "Lire" });
    await complete(ALICE, mission.id);
    await withdraw(BOB, mission.id);
    expect(await total(ALICE)).toBe(mission.points);
    const { rows } = await as(db, ALICE, (tx) =>
      tx.query("select category_id, reason, mission_id from point_events"),
    );
    expect(rows).toEqual([{ category_id: "mission", reason: "Lire", mission_id: null }]);
  });

  it("no longer counts a mission done among those running", async () => {
    const first = await launch(ALICE, lea, { title: "Mission 0" });
    for (let i = 1; i < MISSIONS_RUNNING_CAP; i++)
      await launch(ALICE, lea, { title: `Mission ${i}` });
    await expect(launch(BOB, lea)).rejects.toThrow(/too_many_missions/);
    await complete(ALICE, first.id);
    await launch(BOB, lea, { title: "Encore une" });
  });

  it("gives as many points as the most a gift is worth", async () => {
    const mission = await launch(ALICE, lea, { points: MAX_POINTS_PER_GIFT });
    expect((await complete(ALICE, mission.id)).points).toBe(MAX_POINTS_PER_GIFT);
  });
});

async function relaunch(userId: string | null, missionId: string): Promise<Mission> {
  return as(db, userId, async (tx) => {
    const { rows } = await tx.query<Mission>(
      `select family_id, child_id, title, points, duration_minutes, created_by,
         extract(epoch from ends_at - created_at)::integer / 60 as minutes,
         created_at = now() as started_now
       from public.relaunch_mission($1)`,
      [missionId],
    );
    return rows[0];
  });
}

describe.each(GRANT_MODES)("letting the time pass with %s default grants", (mode) => {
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

  it("starts an expired mission again, the same, from now, in the name of who relaunched it", async () => {
    const mission = await launch(ALICE, lea, { title: "Lire", points: 15, minutes: 60 });
    await endNow(mission.id);
    expect(await relaunch(BOB, mission.id)).toEqual({
      family_id: aliceFamily,
      child_id: lea,
      title: "Lire",
      points: 15,
      duration_minutes: 60,
      created_by: BOB,
      minutes: 60,
      started_now: true,
    });
    expect(await total(ALICE)).toBe(0);
    await complete(ALICE, mission.id);
    expect(await total(ALICE)).toBe(15);
  });

  it("relaunches only an expired mission of the family, not done", async () => {
    const running = await launch(ALICE, lea, { title: "En cours" });
    await expect(relaunch(ALICE, running.id)).rejects.toThrow(/mission_running/);
    const done = await launch(ALICE, lea, { title: "Faite" });
    await complete(ALICE, done.id);
    await endNow(done.id);
    await expect(relaunch(ALICE, done.id)).rejects.toThrow(/mission_done/);
    const theirs = await launch(CAROL, tom);
    await endNow(theirs.id);
    await expect(relaunch(ALICE, theirs.id)).rejects.toThrow(/mission_gone/);
    await expect(relaunch(DAVE, theirs.id)).rejects.toThrow(/mission_gone/);
    await expect(relaunch(null, theirs.id)).rejects.toThrow(/permission denied|not_authenticated/);
  });

  it(`keeps the cap of ${MISSIONS_RUNNING_CAP} missions running`, async () => {
    const over = await launch(ALICE, lea, { title: "Passée" });
    await endNow(over.id);
    for (let i = 0; i < MISSIONS_RUNNING_CAP; i++)
      await launch(ALICE, lea, { title: `Mission ${i}` });
    await expect(relaunch(ALICE, over.id)).rejects.toThrow(/too_many_missions/);
  });

  it("closes an expired mission without moving a point", async () => {
    const mission = await launch(ALICE, lea);
    await endNow(mission.id);
    expect(await withdraw(BOB, mission.id)).toBe(1);
    expect(await total(ALICE)).toBe(0);
  });

  it("never lets parents rewrite a mission's times themselves", async () => {
    const mission = await launch(ALICE, lea);
    await endNow(mission.id);
    await expect(
      as(db, ALICE, (tx) =>
        tx.query("update missions set ends_at = now() + interval '1 hour' where id = $1", [
          mission.id,
        ]),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});
