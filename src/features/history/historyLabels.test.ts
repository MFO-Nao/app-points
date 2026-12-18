import { describe, expect, it } from "vitest";
import { PAST_CATEGORIES } from "@/config/game";
import { givenAtLabel, isUndoableKind, reasonLabel } from "./historyLabels";

describe("reasonLabel", () => {
  it("is what the parent wrote", () => {
    expect(reasonLabel({ reason: "A mis la table", categoryId: "free" })).toBe("A mis la table");
  });

  it("tells the points of a mission done by its text", () => {
    expect(reasonLabel({ reason: "Ranger ta chambre", categoryId: "mission" })).toBe(
      "Mission : ranger ta chambre",
    );
  });

  it("tells the points of a routine finished by its name, and lets them be undone", () => {
    expect(reasonLabel({ reason: "Routine du soir", categoryId: "routine" })).toBe(
      "Routine : routine du soir",
    );
    expect(isUndoableKind({ categoryId: "routine" })).toBe(true);
  });

  it("is the category of points given before, or « Autre » when it is unknown", () => {
    for (const { id, label } of PAST_CATEGORIES) {
      expect(reasonLabel({ reason: null, categoryId: id })).toBe(label);
    }
    expect(reasonLabel({ reason: null, categoryId: "dishes" })).toBe("Autre");
  });
});

describe("care points (US-43)", () => {
  it("tells a meal and a poop cleaned, and never lets them be undone", () => {
    expect(reasonLabel({ reason: null, categoryId: "meal" })).toBe("A mangé");
    expect(reasonLabel({ reason: null, categoryId: "poop" })).toBe("A nettoyé un caca");
    expect(isUndoableKind({ categoryId: "meal" })).toBe(false);
    expect(isUndoableKind({ categoryId: "poop" })).toBe(false);
    expect(isUndoableKind({ categoryId: "free" })).toBe(true);
    expect(isUndoableKind({ categoryId: "mission" })).toBe(true);
    // An object's own keys only: « toString » is not a care.
    expect(isUndoableKind({ categoryId: "toString" })).toBe(true);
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
