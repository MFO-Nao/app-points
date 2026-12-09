import { describe, expect, it } from "vitest";
import { canUndo, undoTimeLeft } from "./undo";

const GIVEN = new Date("2026-12-09T15:00:00.000Z");
const at = (seconds: number) => new Date(GIVEN.getTime() + seconds * 1000);

describe("undoTimeLeft", () => {
  it("counts down from the whole window to 0", () => {
    expect(undoTimeLeft(GIVEN, at(0), 5)).toBe(5 * 60_000);
    expect(undoTimeLeft(GIVEN, at(60), 5)).toBe(4 * 60_000);
    expect(undoTimeLeft(GIVEN, at(5 * 60), 5)).toBe(0);
    expect(undoTimeLeft(GIVEN, at(10 * 60), 5)).toBe(0);
  });

  it("never gives more than the window to a point dated in the future", () => {
    expect(undoTimeLeft(GIVEN, at(-30), 5)).toBe(5 * 60_000);
  });

  it("refuses a window that is not a positive number of minutes", () => {
    expect(() => undoTimeLeft(GIVEN, at(0), 0)).toThrow(RangeError);
    expect(() => undoTimeLeft(GIVEN, at(0), -5)).toThrow(RangeError);
    expect(() => undoTimeLeft(GIVEN, at(0), Number.NaN)).toThrow(RangeError);
  });
});

describe("canUndo", () => {
  it("allows undoing until the window is over, not after", () => {
    expect(canUndo(GIVEN, at(0), 5)).toBe(true);
    expect(canUndo(GIVEN, at(5 * 60 - 1), 5)).toBe(true);
    expect(canUndo(GIVEN, at(5 * 60), 5)).toBe(false);
    expect(canUndo(GIVEN, at(3600), 5)).toBe(false);
  });
});
