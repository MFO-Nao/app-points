import { describe, expect, it } from "vitest";
import { MEAL_FULL_MINUTES } from "@/config/game";
import { fullUntil, isFull, lastMealAt } from "./meal";

const LEA = "lea";
const TOM = "tom";
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 17, 10, 0) + minutes * 60_000);

describe("lastMealAt", () => {
  it("is the latest meal of the child, whatever the order", () => {
    const meals = [
      { childId: LEA, eatenAt: at(0) },
      { childId: TOM, eatenAt: at(300) },
      { childId: LEA, eatenAt: at(200) },
      { childId: LEA, eatenAt: at(100) },
    ];
    expect(lastMealAt(meals, LEA)).toEqual(at(200));
    expect(lastMealAt(meals, TOM)).toEqual(at(300));
  });

  it("is null for a creature that never ate", () => {
    expect(lastMealAt([{ childId: TOM, eatenAt: at(0) }], LEA)).toBeNull();
    expect(lastMealAt([], LEA)).toBeNull();
  });
});

describe("isFull", () => {
  it("is full from the meal until the full time is over, then hungry", () => {
    expect(fullUntil(at(0), MEAL_FULL_MINUTES)).toEqual(at(MEAL_FULL_MINUTES));
    expect(isFull(at(0), at(0), MEAL_FULL_MINUTES)).toBe(true);
    expect(isFull(at(0), at(MEAL_FULL_MINUTES - 1), MEAL_FULL_MINUTES)).toBe(true);
    expect(isFull(at(0), at(MEAL_FULL_MINUTES), MEAL_FULL_MINUTES)).toBe(false);
  });

  it("is hungry when it never ate", () => {
    expect(isFull(null, at(0), MEAL_FULL_MINUTES)).toBe(false);
  });
});
