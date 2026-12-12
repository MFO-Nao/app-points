import { describe, expect, it } from "vitest";
import { isAboutToHatch, progressFor, stageFor, stagesToCelebrate } from "./progress";

const STAGES = [
  { id: "egg", threshold: 0 },
  { id: "baby", threshold: 30 },
  { id: "adult", threshold: 100 },
] as const;

describe("stageFor", () => {
  it.each([
    [0, "egg"],
    [29, "egg"],
    [30, "baby"],
    [99, "baby"],
    [100, "adult"],
    [5000, "adult"],
  ])("with %i points, the stage is %s", (total, expected) => {
    expect(stageFor(total, STAGES).id).toBe(expected);
  });

  it("refuses an invalid total", () => {
    expect(() => stageFor(-1, STAGES)).toThrow(RangeError);
    expect(() => stageFor(2.5, STAGES)).toThrow(RangeError);
    expect(() => stageFor(Number.NaN, STAGES)).toThrow(RangeError);
  });

  it("refuses a total below every stage", () => {
    expect(() => stageFor(5, [{ threshold: 10 }])).toThrow("No stage is reached with 5 points");
    expect(() => stageFor(0, [])).toThrow(RangeError);
  });
});

describe("progressFor", () => {
  it("starts empty at 0 points", () => {
    expect(progressFor(0, STAGES)).toEqual({
      stage: STAGES[0],
      next: STAGES[1],
      pointsToNext: 30,
      ratio: 0,
    });
  });

  it("fills the gauge between two thresholds", () => {
    const progress = progressFor(20, STAGES);
    expect(progress.stage.id).toBe("egg");
    expect(progress.pointsToNext).toBe(10);
    expect(progress.ratio).toBeCloseTo(2 / 3);
  });

  it("starts a new gauge right on a threshold", () => {
    const progress = progressFor(30, STAGES);
    expect(progress.stage.id).toBe("baby");
    expect(progress.next?.id).toBe("adult");
    expect(progress.pointsToNext).toBe(70);
    expect(progress.ratio).toBe(0);
  });

  it("is full with nothing left at the final stage", () => {
    expect(progressFor(250, STAGES)).toEqual({
      stage: STAGES[2],
      next: null,
      pointsToNext: 0,
      ratio: 1,
    });
  });
});

describe("stagesToCelebrate", () => {
  const celebrated = (before: number, after: number) =>
    stagesToCelebrate(before, after, STAGES).map(({ id }) => id);

  it("is empty when no threshold is crossed, or when the total goes down", () => {
    expect(celebrated(0, 10)).toEqual([]);
    expect(celebrated(30, 40)).toEqual([]);
    expect(celebrated(150, 160)).toEqual([]);
    expect(celebrated(20, 20)).toEqual([]);
    expect(celebrated(30, 20)).toEqual([]);
  });

  it("returns the stage reached right on its threshold", () => {
    expect(celebrated(20, 30)).toEqual(["baby"]);
    expect(celebrated(90, 100)).toEqual(["adult"]);
  });

  it("starts with the hatching when an egg goes past the baby stage at once", () => {
    expect(celebrated(0, 120)).toEqual(["baby", "adult"]);
  });

  it("returns only the highest stage when a hatched creature skips one", () => {
    const longer = [...STAGES, { id: "giant", threshold: 200 }];
    expect(stagesToCelebrate(30, 250, longer).map(({ id }) => id)).toEqual(["giant"]);
  });

  it("refuses invalid totals", () => {
    expect(() => celebrated(-10, 10)).toThrow(RangeError);
    expect(() => celebrated(10, 1.5)).toThrow(RangeError);
  });
});

describe("isAboutToHatch", () => {
  it.each([
    [0, false],
    [19, false],
    [20, true],
    [29, true],
    [30, false],
    [5000, false],
  ])("with %i points and a crack at 2/3, the egg is cracked: %s", (total, expected) => {
    expect(isAboutToHatch(total, STAGES, 2 / 3)).toBe(expected);
  });

  it("never cracks a creature with a single stage", () => {
    expect(isAboutToHatch(50, [{ threshold: 0 }], 0.5)).toBe(false);
  });

  it("refuses a crack ratio outside 0 to 1", () => {
    for (const ratio of [0, 1, -0.5, 1.5, Number.NaN]) {
      expect(() => isAboutToHatch(10, STAGES, ratio)).toThrow(RangeError);
    }
  });

  it("refuses an invalid total", () => {
    expect(() => isAboutToHatch(-1, STAGES, 0.5)).toThrow(RangeError);
  });
});
