import { describe, expect, it, vi } from "vitest";
import { forgetLocalPoints, LEGACY_POINTS_KEYS } from "./legacyLocalPoints";

describe("forgetLocalPoints", () => {
  it("removes the journals of the first iteration", () => {
    const storage = { removeItem: vi.fn() };
    forgetLocalPoints(storage);
    expect(storage.removeItem.mock.calls.map(([key]) => key)).toEqual([...LEGACY_POINTS_KEYS]);
  });

  it("does nothing without storage, or when the browser blocks it", () => {
    expect(() => forgetLocalPoints(null)).not.toThrow();
    const blocked = {
      removeItem: vi.fn(() => {
        throw new Error("SecurityError");
      }),
    };
    expect(() => forgetLocalPoints(blocked)).not.toThrow();
  });
});
