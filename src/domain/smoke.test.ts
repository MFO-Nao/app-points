import { describe, expect, it } from "vitest";

// Placeholder until the first domain function lands (US-05).
// Proves the unit test pipeline runs locally and in CI.
describe("unit test pipeline", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});
