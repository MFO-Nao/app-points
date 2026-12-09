import { describe, expect, it } from "vitest";
import { CATEGORIES } from "@/config/game";
import { categoryLabel, givenAtLabel } from "./historyLabels";

describe("categoryLabel", () => {
  it("uses the game's label, and « Autre » for a category the game no longer has", () => {
    expect(categoryLabel(CATEGORIES[0].id)).toBe(CATEGORIES[0].label);
    expect(categoryLabel("dishes")).toBe("Autre");
  });
});

describe("givenAtLabel", () => {
  const now = new Date(2026, 11, 9, 16, 0);

  it("says today, yesterday, then the day", () => {
    expect(givenAtLabel(new Date(2026, 11, 9, 14, 32), now)).toBe("Aujourd'hui 14:32");
    expect(givenAtLabel(new Date(2026, 11, 8, 9, 5), now)).toBe("Hier 09:05");
    expect(givenAtLabel(new Date(2026, 11, 7, 18, 0), now)).toBe("lun. 7 déc. 18:00");
  });
});
