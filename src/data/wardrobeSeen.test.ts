import { describe, expect, it, vi } from "vitest";
import { createWardrobeSeen, WARDROBE_SEEN_KEY } from "./wardrobeSeen";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void values.set(key, value)),
  };
}

describe("wardrobeSeen", () => {
  it("remembers, child by child and on the phone, how many accessories were seen", () => {
    const storage = memoryStorage();
    const seen = createWardrobeSeen(() => storage);
    expect(seen.seen("a")).toBeNull();
    seen.mark("a", 2);
    seen.mark("b", 1);
    expect(seen.seen("a")).toBe(2);
    const again = createWardrobeSeen(() => storage);
    expect([again.seen("a"), again.seen("b")]).toEqual([2, 1]);
  });

  it("tells listeners when a count changes, not when it stays, until they stop listening", () => {
    const seen = createWardrobeSeen(() => memoryStorage());
    const listener = vi.fn();
    const stop = seen.subscribe(listener);
    seen.mark("a", 1);
    seen.mark("a", 1);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    seen.mark("a", 2);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("starts afresh from what it cannot read", () => {
    for (const stored of ["not json", JSON.stringify({ a: -1 })]) {
      const seen = createWardrobeSeen(() => memoryStorage({ [WARDROBE_SEEN_KEY]: stored }));
      expect(seen.seen("a")).toBeNull();
    }
  });

  it("keeps the counts for the visit when the storage is blocked, or missing", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    for (const storage of [blocked, null]) {
      const seen = createWardrobeSeen(() => storage);
      seen.mark("a", 3);
      expect(seen.seen("a")).toBe(3);
    }
  });
});
