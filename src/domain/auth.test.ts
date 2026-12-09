import { describe, expect, it } from "vitest";
import { isEmail, isSixDigitCode, normalizeCode, normalizeEmail } from "./auth";

describe("e-mail", () => {
  it("is trimmed and lowercased", () => {
    expect(normalizeEmail("  Parent@Example.COM ")).toBe("parent@example.com");
  });

  it.each(["parent@example.com", " Parent@Example.fr "])("accepts %s", (email) => {
    expect(isEmail(email)).toBe(true);
  });

  it.each(["", "parent", "parent@", "parent@example", "pa rent@example.com", "@example.com"])(
    "refuses %j",
    (email) => {
      expect(isEmail(email)).toBe(false);
    },
  );
});

describe("code", () => {
  it("drops spaces", () => {
    expect(normalizeCode(" 123 456 ")).toBe("123456");
  });

  it.each(["123456", "123 456", "000000"])("accepts %j", (code) => {
    expect(isSixDigitCode(code)).toBe(true);
  });

  it.each(["", "12345", "1234567", "12345a", "abcdef"])("refuses %j", (code) => {
    expect(isSixDigitCode(code)).toBe(false);
  });
});
