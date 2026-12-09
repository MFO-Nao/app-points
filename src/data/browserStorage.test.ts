import { afterEach, describe, expect, it, vi } from "vitest";
import { browserStorage } from "./browserStorage";

describe("browserStorage", () => {
  afterEach(() => vi.unstubAllGlobals());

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
