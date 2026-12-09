import { afterEach, describe, expect, it, vi } from "vitest";
import { browserStorage, forgetLocalPoints, LEGACY_POINTS_KEYS } from "./legacyLocalPoints";

describe("forgetLocalPoints", () => {
  afterEach(() => vi.unstubAllGlobals());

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

  it("finds no storage on the server, nor when reading it is blocked", () => {
    expect(browserStorage()).toBeNull();
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("SecurityError");
      },
    });
    expect(browserStorage()).toBeNull();
    const localStorage = { removeItem: vi.fn() };
    vi.stubGlobal("window", { localStorage });
    expect(browserStorage()).toBe(localStorage);
  });
});
