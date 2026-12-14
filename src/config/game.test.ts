import { describe, expect, it } from "vitest";
import { isGiftPoints } from "@/domain/gift";
import {
  ACCESSORIES,
  DEFAULT_POINTS_PER_GIFT,
  EGG_CRACK_RATIO,
  MAX_POINTS_PER_GIFT,
  PALETTES,
  PAST_CATEGORIES,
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

  it("has 6 accessories with unique ids, earned between two stages after hatching", () => {
    expect(ACCESSORIES).toHaveLength(6);
    expect(new Set(ACCESSORIES.map((accessory) => accessory.id)).size).toBe(6);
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

  it("has 4 slots, each with at least one accessory", () => {
    expect(SLOTS.map(({ id }) => id)).toEqual(["head", "eyes", "neck", "forehead"]);
    expect(new Set(ACCESSORIES.map(({ slot }) => slot))).toEqual(
      new Set(SLOTS.map(({ id }) => id)),
    );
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
});
