import { describe, expect, it } from "vitest";
import { isGiftPoints } from "@/domain/gift";
import {
  ACCESSORIES,
  DEFAULT_POINTS_PER_GIFT,
  EGG_CRACK_RATIO,
  FOODS,
  MAX_POINTS_PER_GIFT,
  MEAL_FULL_MINUTES,
  CARE_POINTS,
  MAX_RUNNING_MISSIONS,
  MAX_VISIBLE_POOPS,
  MISSION_DURATIONS_MINUTES,
  PALETTES,
  PAST_CATEGORIES,
  POOP_DELAY_MINUTES,
  SLOTS,
  SPECIES,
  STAGES,
  UNDO_WINDOW_MINUTES,
} from "./game";

describe("game config", () => {
  it("has 5 stages starting at 0 with increasing thresholds", () => {
    expect(STAGES.map((stage) => stage.id)).toEqual(["egg", "baby", "small", "big", "adult"]);
    expect(STAGES[0].threshold).toBe(0);
    for (let i = 1; i < STAGES.length; i++) {
      expect(STAGES[i].threshold).toBeGreaterThan(STAGES[i - 1].threshold);
    }
  });

  it("has 16 accessories with unique ids, earned between two stages after hatching", () => {
    expect(ACCESSORIES).toHaveLength(16);
    expect(new Set(ACCESSORIES.map((accessory) => accessory.id)).size).toBe(16);
    const stageThresholds: number[] = STAGES.map((stage) => stage.threshold);
    for (let i = 0; i < ACCESSORIES.length; i++) {
      const { threshold } = ACCESSORIES[i];
      expect(Number.isInteger(threshold)).toBe(true);
      expect(threshold).toBeGreaterThan(STAGES[1].threshold);
      // Never on a stage threshold: an accessory is a reward of its own, between evolutions.
      expect(stageThresholds).not.toContain(threshold);
      if (i > 0) expect(threshold).toBeGreaterThan(ACCESSORIES[i - 1].threshold);
    }
  });

  it("has 4 slots of 4 accessories, each with one to earn before the first growth", () => {
    expect(SLOTS.map(({ id }) => id)).toEqual(["head", "eyes", "neck", "forehead"]);
    for (const { id } of SLOTS) {
      const accessories = ACCESSORIES.filter(({ slot }) => slot === id);
      expect(accessories, id).toHaveLength(4);
      expect(accessories[0].threshold, id).toBeLessThan(STAGES[2].threshold);
    }
  });

  it("keeps 3 accessories to earn once the creature is an adult", () => {
    const adult = STAGES[STAGES.length - 1].threshold;
    expect(ACCESSORIES.filter(({ threshold }) => threshold > adult)).toHaveLength(3);
  });

  it("has 6 palettes with unique ids and valid hex colors", () => {
    expect(PALETTES).toHaveLength(6);
    expect(new Set(PALETTES.map((palette) => palette.id)).size).toBe(6);
    for (const palette of PALETTES) {
      for (const tone of [palette.body, palette.dark, palette.light]) {
        expect(tone).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it("has 3 species with unique ids and names, whose eggs do not tell what is inside", () => {
    expect(SPECIES).toHaveLength(3);
    for (const key of ["id", "label", "eggLabel"] as const) {
      expect(new Set(SPECIES.map((species) => species[key])).size).toBe(3);
    }
    for (const { eggLabel } of SPECIES) {
      for (const { label } of SPECIES) {
        expect(eggLabel.toLowerCase()).not.toContain(label.toLowerCase());
      }
    }
  });

  it("gives each species its own food", () => {
    const foods = SPECIES.map(({ food }) => food);
    expect(new Set(foods).size).toBe(SPECIES.length);
    for (const food of foods) expect(FOODS.map(({ id }) => id)).toContain(food);
  });

  it("caps a gift at a whole number of points", () => {
    expect(Number.isInteger(MAX_POINTS_PER_GIFT)).toBe(true);
    expect(MAX_POINTS_PER_GIFT).toBeGreaterThan(0);
  });

  it("starts a gift from a number of points it allows", () => {
    expect(isGiftPoints(DEFAULT_POINTS_PER_GIFT, MAX_POINTS_PER_GIFT)).toBe(true);
  });

  it("still names the categories of the points given before", () => {
    expect(PAST_CATEGORIES.map(({ id }) => id)).toEqual([
      "tidy-room",
      "first-time-listening",
      "heart",
    ]);
  });

  it("cracks the egg part of the way to hatching, never at the start nor once hatched", () => {
    expect(EGG_CRACK_RATIO).toBeGreaterThan(0);
    expect(EGG_CRACK_RATIO).toBeLessThan(1);
  });

  it("lets a point be undone for 5 minutes", () => {
    expect(UNDO_WINDOW_MINUTES).toBe(5);
  });

  it("offers mission durations in whole minutes, shortest first", () => {
    expect(MISSION_DURATIONS_MINUTES.length).toBeGreaterThan(0);
    for (let i = 0; i < MISSION_DURATIONS_MINUTES.length; i++) {
      const minutes = MISSION_DURATIONS_MINUTES[i];
      expect(Number.isInteger(minutes)).toBe(true);
      expect(minutes).toBeGreaterThan(0);
      if (i > 0) expect(minutes).toBeGreaterThan(MISSION_DURATIONS_MINUTES[i - 1]);
    }
  });

  it("lets a child have at least one mission running", () => {
    expect(Number.isInteger(MAX_RUNNING_MISSIONS)).toBe(true);
    expect(MAX_RUNNING_MISSIONS).toBeGreaterThan(0);
  });

  it("keeps a creature full for whole minutes, within what the database accepts (a day)", () => {
    expect(Number.isInteger(MEAL_FULL_MINUTES)).toBe(true);
    expect(MEAL_FULL_MINUTES).toBeGreaterThan(0);
    expect(MEAL_FULL_MINUTES).toBeLessThanOrEqual(24 * 60);
  });

  it("rewards a care with whole points, within what the database gives (10)", () => {
    expect(Number.isInteger(CARE_POINTS)).toBe(true);
    expect(CARE_POINTS).toBeGreaterThan(0);
    expect(CARE_POINTS).toBeLessThanOrEqual(10);
  });

  it("brings a poop some whole minutes after each meal", () => {
    expect(Number.isInteger(POOP_DELAY_MINUTES)).toBe(true);
    expect(POOP_DELAY_MINUTES).toBeGreaterThan(0);
  });

  it("shows at least one poop at once, and never more than fit around the creature", () => {
    expect(Number.isInteger(MAX_VISIBLE_POOPS)).toBe(true);
    expect(MAX_VISIBLE_POOPS).toBeGreaterThan(0);
    expect(MAX_VISIBLE_POOPS).toBeLessThanOrEqual(4);
  });
});
