import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { otherThreshold, recovery, retune, RetuneError, TEST_VALUES_MARK } from "./retune.mjs";

// During check:config, game.ts holds the test values: they are a valid game too.
const GAME = readFileSync("src/config/game.ts", "utf8").replace(`${TEST_VALUES_MARK}\n`, "");

const game = ({
  stages = "0, 30, 150",
  accessories = "60, 80",
  max = "50",
  first = "10",
  crack = "2 / 3",
  durations = "30, 60",
  running = "3",
  full = "120",
  poop = "180",
  poops = "3",
  care = "1",
  routines = "3",
  tasks = "8",
  starts = "1140",
  ends = "1260",
} = {}) => `
export const STAGES = [${stages
  .split(", ")
  .map((t, i) => `{ id: "s${i}", threshold: ${t} }`)
  .join(", ")}] as const;
export const ACCESSORIES = [${accessories
  .split(", ")
  .map((t, i) => `{ id: "a${i}", threshold: ${t}, slot: "head" }`)
  .join(", ")}] as const satisfies readonly { threshold: number }[];
export const EGG_CRACK_RATIO = ${crack};
export const MAX_POINTS_PER_GIFT = ${max};
export const DEFAULT_POINTS_PER_GIFT = ${first};
export const MISSION_DURATIONS_MINUTES = [${durations}] as const;
export const MAX_RUNNING_MISSIONS = ${running};
export const MEAL_FULL_MINUTES = ${full};
export const POOP_DELAY_MINUTES = ${poop};
export const MAX_VISIBLE_POOPS = ${poops};
export const CARE_POINTS = ${care};
export const MAX_ROUTINES = ${routines};
export const MAX_ROUTINE_TASKS = ${tasks};
export const DEFAULT_ROUTINE_START_MINUTES = ${starts};
export const DEFAULT_ROUTINE_END_MINUTES = ${ends};
`;

describe("retune", () => {
  it("changes every value of the real game.ts, keeping the number and the order of entries", () => {
    const { source, changes } = retune(GAME);
    expect(source.startsWith(TEST_VALUES_MARK)).toBe(true);
    for (const name of ["STAGES", "ACCESSORIES"]) {
      const real = [...GAME.matchAll(/threshold: (\d+)/g)].map((m) => Number(m[1]));
      expect(changes[name].length).toBeGreaterThan(0);
      for (const [i, value] of changes[name].entries()) {
        if (i > 0) expect(value).toBeGreaterThan(changes[name][i - 1]);
      }
      expect(real.length).toBe(changes.STAGES.length + changes.ACCESSORIES.length);
    }
    expect(source).toContain(`MAX_POINTS_PER_GIFT = ${changes.MAX_POINTS_PER_GIFT};`);
    expect(source).toContain(`DEFAULT_POINTS_PER_GIFT = ${changes.DEFAULT_POINTS_PER_GIFT};`);
    // Only numbers change: the rest of the file is kept as it is.
    expect(source.replace(/\d+( \/ \d+)?/g, "N")).toBe(
      `${TEST_VALUES_MARK}\n${GAME}`.replace(/\d+( \/ \d+)?/g, "N"),
    );
  });

  it("follows an accessory added or removed, with no change to the script", () => {
    const { changes } = retune(game({ accessories: "60, 80, 100" }));
    expect(changes.ACCESSORIES).toEqual([60, 80, 100].map(otherThreshold));
    expect(retune(game({ accessories: "60" })).changes.ACCESSORIES).toEqual([otherThreshold(60)]);
  });

  it("gives every threshold above 4 another value, and keeps 0 and their order", () => {
    // 1 to 4 would stay the same: the check says so (see below) rather than prove nothing.
    expect(otherThreshold(0)).toBe(0);
    for (let value = 5; value < 5000; value++) {
      expect(otherThreshold(value)).not.toBe(value);
      expect(otherThreshold(value + 1)).toBeGreaterThanOrEqual(otherThreshold(value));
    }
  });

  it("picks other points for a gift and another crack ratio", () => {
    expect(retune(game({ max: "1", first: "1", crack: "1 / 2" })).changes).toMatchObject({
      MAX_POINTS_PER_GIFT: 2,
      DEFAULT_POINTS_PER_GIFT: 2,
      EGG_CRACK_RATIO: "1 / 3",
    });
    expect(retune(game({ max: "3", first: "2" })).changes).toMatchObject({
      MAX_POINTS_PER_GIFT: 2,
      DEFAULT_POINTS_PER_GIFT: 1,
    });
  });

  it("picks other mission durations, in the same order, and another most of missions running", () => {
    expect(retune(game({ durations: "30, 60, 1440", running: "3" })).changes).toMatchObject({
      MISSION_DURATIONS_MINUTES: [30, 60, 1440].map(otherThreshold),
      MAX_RUNNING_MISSIONS: 2,
    });
    expect(retune(game({ running: "1" })).changes.MAX_RUNNING_MISSIONS).toBe(2);
    const { changes } = retune(GAME);
    expect(changes.MISSION_DURATIONS_MINUTES.length).toBeGreaterThan(0);
    for (const [i, value] of changes.MISSION_DURATIONS_MINUTES.entries()) {
      if (i > 0) expect(value).toBeGreaterThan(changes.MISSION_DURATIONS_MINUTES[i - 1]);
    }
  });

  it("keeps a creature full for another number of minutes", () => {
    expect(retune(game({ full: "120" })).changes.MEAL_FULL_MINUTES).toBe(otherThreshold(120));
    expect(retune(GAME).changes.MEAL_FULL_MINUTES).not.toBe(
      Number(/MEAL_FULL_MINUTES = (\d+)/.exec(GAME)[1]),
    );
  });

  it("brings poops at another time, and shows another number of them", () => {
    expect(retune(game({ poop: "180", poops: "3" })).changes).toMatchObject({
      POOP_DELAY_MINUTES: otherThreshold(180),
      MAX_VISIBLE_POOPS: 2,
    });
    expect(retune(game({ poops: "1" })).changes.MAX_VISIBLE_POOPS).toBe(2);
  });

  it("rewards a care with another number of points, from 1 to 10", () => {
    expect(retune(game({ care: "1" })).changes.CARE_POINTS).toBe(2);
    expect(retune(game({ care: "10" })).changes.CARE_POINTS).toBe(9);
  });

  it("picks another most of routines and tasks, and other default hours", () => {
    expect(retune(game()).changes).toMatchObject({
      MAX_ROUTINES: 2,
      MAX_ROUTINE_TASKS: 7,
      DEFAULT_ROUTINE_START_MINUTES: 1080,
      DEFAULT_ROUTINE_END_MINUTES: 1245,
    });
    expect(retune(game({ routines: "1", tasks: "1" })).changes).toMatchObject({
      MAX_ROUTINES: 2,
      MAX_ROUTINE_TASKS: 2,
    });
    expect(retune(game({ starts: "0", ends: "30" })).changes).toMatchObject({
      DEFAULT_ROUTINE_START_MINUTES: 15,
      DEFAULT_ROUTINE_END_MINUTES: 45,
    });
  });

  it("fails clearly when the file has another shape", () => {
    const cases = [
      [game().replace("export const STAGES", "export const LEVELS"), "STAGES not found"],
      [game({ stages: "0, base + 1" }), "STAGES[1].threshold must be a plain number"],
      [game({ max: "Math.max(5, 9)" }), "MAX_POINTS_PER_GIFT must be a plain number"],
      [game({ stages: "0, 2.5" }), "STAGES[1].threshold must be a whole number"],
      [game({ stages: "0, 4" }), "threshold 4 would stay the same"],
      [game({ stages: "0, 8, 9" }), "would merge"],
      [
        game().replace("export const STAGES = [", "export const STAGES = new Set(["),
        "STAGES must be an array",
      ],
      [game({ stages: "" }).replace('{ id: "s0", threshold:  }', ""), "STAGES is empty"],
      [game().replace('{ id: "s1", threshold: 30 }', '{ id: "s1" }'), "STAGES[1] has no threshold"],
      [game({ durations: "" }), "MISSION_DURATIONS_MINUTES must be a list"],
      [
        game({ durations: "30, 4" }),
        "MISSION_DURATIONS_MINUTES[1] must be a whole number, 5 or more",
      ],
      [game({ running: "count" }), "MAX_RUNNING_MISSIONS must be a plain number"],
      [game({ full: "4" }), "MEAL_FULL_MINUTES must be a whole number, 5 or more"],
      [game({ poop: "4" }), "POOP_DELAY_MINUTES must be a whole number, 5 or more"],
      [game({ poops: "many" }), "MAX_VISIBLE_POOPS must be a plain number"],
      [game({ care: "11" }), "CARE_POINTS must be a whole number from 1 to 10"],
      [game({ care: "0" }), "CARE_POINTS must be a whole number from 1 to 10"],
      [game({ starts: "1140", ends: "1100" }), "must be quarter hours of a day"],
      [game({ starts: "1150" }), "must be quarter hours of a day"],
      [game({ ends: "1440" }), "must be quarter hours of a day"],
    ];
    for (const [source, message] of cases) {
      expect(() => retune(source), message).toThrow(RetuneError);
      expect(() => retune(source)).toThrow(message);
    }
  });
});

describe("recovery", () => {
  const retuned = retune(GAME).source;

  it("puts game.ts back only while it still holds the test values", () => {
    expect(recovery(retuned, true)).toBe("restore");
    expect(recovery(GAME, false)).toBe("none");
  });

  it("never overwrites a game.ts put back or changed since, with an old backup", () => {
    const changed = GAME.replace(
      /threshold: (\d+)/,
      (_, value) => `threshold: ${Number(value) + 1}`,
    );
    expect(recovery(changed, true)).toBe("drop-backup");
  });

  it("stops when test values are left with no backup", () => {
    expect(recovery(retuned, false)).toBe("stuck");
  });
});
