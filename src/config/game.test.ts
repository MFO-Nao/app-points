import { describe, expect, it } from "vitest";
import { CATEGORIES, PALETTES, STAGES, UNDO_WINDOW_MINUTES } from "./game";

describe("game config", () => {
  it("has 5 stages starting at 0 with increasing thresholds", () => {
    expect(STAGES.map((stage) => stage.id)).toEqual(["egg", "baby", "small", "big", "adult"]);
    expect(STAGES[0].threshold).toBe(0);
    for (let i = 1; i < STAGES.length; i++) {
      expect(STAGES[i].threshold).toBeGreaterThan(STAGES[i - 1].threshold);
    }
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

  it("has 3 categories with unique ids, each worth a positive whole number of points", () => {
    expect(CATEGORIES).toHaveLength(3);
    expect(new Set(CATEGORIES.map((category) => category.id)).size).toBe(3);
    for (const category of CATEGORIES) {
      expect(Number.isInteger(category.points)).toBe(true);
      expect(category.points).toBeGreaterThan(0);
    }
  });

  it("lets a point be undone for 5 minutes", () => {
    expect(UNDO_WINDOW_MINUTES).toBe(5);
  });
});
