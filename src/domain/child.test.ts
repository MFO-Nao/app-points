import { describe, expect, it } from "vitest";
import { FIRST_NAME_MAX_LENGTH, isFirstName, normalizeFirstName } from "./child";

describe("first name", () => {
  it("is trimmed, with inner spaces collapsed", () => {
    expect(normalizeFirstName("  Léa   Rose ")).toBe("Léa Rose");
  });

  it.each(["Léa", " Jean-Noël ", "Zoé 🌸", "a".repeat(FIRST_NAME_MAX_LENGTH)])(
    "accepts %j",
    (name) => {
      expect(isFirstName(name)).toBe(true);
    },
  );

  it.each(["", "   ", "a".repeat(FIRST_NAME_MAX_LENGTH + 1)])("refuses %j", (name) => {
    expect(isFirstName(name)).toBe(false);
  });

  it("counts an emoji as one character", () => {
    expect(isFirstName("🌸".repeat(FIRST_NAME_MAX_LENGTH))).toBe(true);
  });
});
