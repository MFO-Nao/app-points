import { describe, expect, it } from "vitest";
import { isGiftPoints, isReason, normalizeReason, REASON_MAX_LENGTH } from "./gift";

const MAX = 50;

describe("isGiftPoints", () => {
  it("takes whole numbers from 1 to the maximum", () => {
    for (const points of [1, 17, MAX]) expect(isGiftPoints(points, MAX), `${points}`).toBe(true);
    for (const points of [0, -5, 2.5, MAX + 1, NaN, Infinity]) {
      expect(isGiftPoints(points, MAX), `${points}`).toBe(false);
    }
  });
});

describe("reason", () => {
  it("is stored without useless spaces", () => {
    expect(normalizeReason("  a mis \n la   table ")).toBe("a mis la table");
  });

  it("is 1 to 60 characters long, accents and simple emoji counting as one", () => {
    expect(isReason("👍")).toBe(true);
    expect(isReason("é".repeat(REASON_MAX_LENGTH))).toBe(true);
    expect(isReason("👍".repeat(REASON_MAX_LENGTH))).toBe(true);
    expect(isReason("é".repeat(REASON_MAX_LENGTH + 1))).toBe(false);
    expect(isReason("")).toBe(false);
    expect(isReason("   ")).toBe(false);
  });
});
