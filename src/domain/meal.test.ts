import { describe, expect, it } from "vitest";
import { MAX_VISIBLE_POOPS, MEAL_FULL_MINUTES, POOP_DELAY_MINUTES } from "@/config/game";
import { fullUntil, isFull, lastMealAt, nextPoopAt, poopAt, visiblePoops } from "./meal";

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

const DELAY = POOP_DELAY_MINUTES;
const meal = (id: string, minutes: number, cleaned = false, childId = LEA) => ({
  id,
  childId,
  eatenAt: at(minutes),
  cleaned,
});
const ids = (meals: { id: string }[]) => meals.map(({ id }) => id);

describe("visiblePoops", () => {
  it("shows a poop from the delay after the meal, not before", () => {
    const meals = [meal("a", 0)];
    expect(poopAt(at(0), DELAY)).toEqual(at(DELAY));
    expect(visiblePoops(meals, LEA, at(DELAY - 1), DELAY, MAX_VISIBLE_POOPS)).toEqual([]);
    expect(ids(visiblePoops(meals, LEA, at(DELAY), DELAY, MAX_VISIBLE_POOPS))).toEqual(["a"]);
  });

  it("hides a cleaned poop, and the poops of other children", () => {
    const meals = [meal("a", 0, true), meal("b", 1, false, TOM), meal("c", 2)];
    expect(ids(visiblePoops(meals, LEA, at(DELAY + 5), DELAY, MAX_VISIBLE_POOPS))).toEqual(["c"]);
  });

  it("keeps only the last poops that appeared, the oldest of them first", () => {
    const meals = [meal("d", 30), meal("a", 0), meal("c", 20), meal("b", 10), meal("e", 40)];
    const now = at(DELAY + 40);
    expect(ids(visiblePoops(meals, LEA, now, DELAY, 2))).toEqual(["d", "e"]);
    expect(visiblePoops(meals, LEA, now, DELAY, MAX_VISIBLE_POOPS)).toHaveLength(
      Math.min(MAX_VISIBLE_POOPS, meals.length),
    );
    // A poop on its way does not push out those already there.
    expect(ids(visiblePoops(meals, LEA, at(DELAY + 25), DELAY, 2))).toEqual(["b", "c"]);
  });

  it("is clean once the poops shown are cleaned: older ones never come back", () => {
    const meals = [meal("a", 0), meal("b", 10), meal("c", 20, true), meal("d", 30, true)];
    const now = at(DELAY + 30);
    expect(visiblePoops(meals, LEA, now, DELAY, 2)).toEqual([]);
    expect(ids(visiblePoops(meals, LEA, now, DELAY, 3))).toEqual(["b"]);
    // A new poop moves the window on: the older one stays gone.
    const later = [...meals, meal("e", 40)];
    expect(ids(visiblePoops(later, LEA, at(DELAY + 40), DELAY, 3))).toEqual(["e"]);
  });
});

describe("nextPoopAt", () => {
  it("is when the next poop on its way appears, or null", () => {
    const meals = [meal("a", 0), meal("b", 30), meal("c", 10), meal("d", 20, true)];
    expect(nextPoopAt(meals, LEA, at(DELAY), DELAY)).toEqual(at(DELAY + 10));
    expect(nextPoopAt(meals, LEA, at(DELAY + 30), DELAY)).toBeNull();
    expect(nextPoopAt([meal("e", 0, false, TOM)], LEA, at(0), DELAY)).toBeNull();
  });
});
