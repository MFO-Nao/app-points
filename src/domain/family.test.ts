import { describe, expect, it } from "vitest";
import {
  FAMILY_CODE_ALPHABET,
  FAMILY_CODE_LENGTH,
  isFamilyCode,
  normalizeFamilyCode,
} from "./family";

describe("family code", () => {
  it("leaves out characters that look alike", () => {
    for (const ambiguous of ["0", "O", "1", "I", "L"]) {
      expect(FAMILY_CODE_ALPHABET).not.toContain(ambiguous);
    }
    expect(FAMILY_CODE_LENGTH).toBe(6);
  });

  it("is uppercased, without spaces or dashes", () => {
    expect(normalizeFamilyCode(" abc 23-4 ")).toBe("ABC234");
  });

  it.each(["ABC234", "abc234", "abc 234", "ABC-234", "ZZZZZZ"])("accepts %j", (code) => {
    expect(isFamilyCode(code)).toBe(true);
  });

  it.each(["", "ABC23", "ABC2345", "ABC230", "ABCO23", "ABC12I", "ABC-L2", "ABC!23"])(
    "refuses %j",
    (code) => {
      expect(isFamilyCode(code)).toBe(false);
    },
  );
});
