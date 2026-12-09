import { describe, expect, it } from "vitest";
import { accessoriesCrossed, unlockedAccessories } from "./accessories";

const BOW = { id: "bow", threshold: 60 };
const HAT = { id: "hat", threshold: 100 };
const CAPE = { id: "cape", threshold: 550 };
// Given out of order on purpose: crossings come back by increasing threshold.
const ACCESSORIES = [HAT, BOW, CAPE];

describe("unlockedAccessories", () => {
  it("unlocks an accessory from its threshold on", () => {
    expect(unlockedAccessories(0, ACCESSORIES)).toEqual([]);
    expect(unlockedAccessories(59, ACCESSORIES)).toEqual([]);
    expect(unlockedAccessories(60, ACCESSORIES)).toEqual([BOW]);
    expect(unlockedAccessories(100, ACCESSORIES)).toEqual([HAT, BOW]);
    expect(unlockedAccessories(10_000, ACCESSORIES)).toEqual(ACCESSORIES);
  });

  it("refuses a total that is not a whole number of points", () => {
    expect(() => unlockedAccessories(-10, ACCESSORIES)).toThrow(RangeError);
    expect(() => unlockedAccessories(1.5, ACCESSORIES)).toThrow(RangeError);
  });
});

describe("accessoriesCrossed", () => {
  it("returns the accessory whose threshold was just reached", () => {
    expect(accessoriesCrossed(50, 60, ACCESSORIES)).toEqual([BOW]);
    expect(accessoriesCrossed(59, 70, ACCESSORIES)).toEqual([BOW]);
  });

  it("returns nothing when no threshold is crossed", () => {
    expect(accessoriesCrossed(60, 70, ACCESSORIES)).toEqual([]);
    expect(accessoriesCrossed(40, 50, ACCESSORIES)).toEqual([]);
    expect(accessoriesCrossed(70, 70, ACCESSORIES)).toEqual([]);
  });

  it("returns nothing when the total goes down (a point undone)", () => {
    expect(accessoriesCrossed(60, 50, ACCESSORIES)).toEqual([]);
  });

  it("returns every accessory crossed at once, by increasing threshold", () => {
    expect(accessoriesCrossed(0, 600, ACCESSORIES)).toEqual([BOW, HAT, CAPE]);
  });

  it("refuses totals that are not whole numbers of points", () => {
    expect(() => accessoriesCrossed(-1, 60, ACCESSORIES)).toThrow(RangeError);
    expect(() => accessoriesCrossed(0, 60.5, ACCESSORIES)).toThrow(RangeError);
  });
});
