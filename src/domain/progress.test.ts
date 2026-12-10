import { describe, expect, it } from "vitest";
import { isAboutToHatch, progressFor, stageCrossed, stageFor } from "./progress";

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

describe("stageCrossed", () => {
  it("is null when no threshold is crossed", () => {
    expect(stageCrossed(0, 10, STAGES)).toBeNull();
    expect(stageCrossed(30, 40, STAGES)).toBeNull();
    expect(stageCrossed(150, 160, STAGES)).toBeNull();
    expect(stageCrossed(20, 20, STAGES)).toBeNull();
  });

  it("returns the stage reached right on its threshold", () => {
    expect(stageCrossed(20, 30, STAGES)?.id).toBe("baby");
    expect(stageCrossed(90, 100, STAGES)?.id).toBe("adult");
  });

  it("returns the highest stage when several thresholds are crossed at once", () => {
    expect(stageCrossed(0, 120, STAGES)?.id).toBe("adult");
  });

  it("refuses invalid totals", () => {
    expect(() => stageCrossed(-10, 10, STAGES)).toThrow(RangeError);
    expect(() => stageCrossed(10, 1.5, STAGES)).toThrow(RangeError);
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
