import { describe, expect, it, vi } from "vitest";
import { createLocalPointsRepository, type KeyValueStorage } from "./localPointsRepository";

const KEY = "eclo.pointEvents.v2";
const CHILD = "0b5c3d6e-7f80-4a91-b2c3-d4e5f6a7b8c9";
const NOW = new Date("2026-12-08T10:00:00.000Z");

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    items,
  };
}

describe("localPointsRepository", () => {
  it("starts empty", () => {
    expect(createLocalPointsRepository(memoryStorage()).loadEvents()).toEqual([]);
  });

  it("leaves behind the points of v1, given before children existed", () => {
    const v1 = JSON.stringify([{ categoryId: "heart", points: 10, givenAt: NOW }]);
    const storage = memoryStorage({ "eclo.pointEvents.v1": v1 });
    expect(createLocalPointsRepository(storage).loadEvents()).toEqual([]);
  });

  it("records the points of the category for the child, with the date, in storage", () => {
    const storage = memoryStorage();
    const repository = createLocalPointsRepository(storage, () => NOW);

    const event = repository.addEvent(CHILD, "heart");

    expect(event).toEqual({
      childId: CHILD,
      categoryId: "heart",
      points: 10,
      givenAt: NOW.toISOString(),
    });
    expect(repository.loadEvents()).toEqual([event]);
    expect(JSON.parse(storage.items.get(KEY) ?? "")).toEqual([event]);
    // A new repository on the same storage (the app reopened) reads the points back.
    expect(createLocalPointsRepository(storage).loadEvents()).toEqual([event]);
  });

  it("keeps the same array until a point is added", () => {
    const repository = createLocalPointsRepository(memoryStorage());
    const before = repository.loadEvents();
    expect(repository.loadEvents()).toBe(before);
    repository.addEvent(CHILD, "tidy-room");
    expect(repository.loadEvents()).not.toBe(before);
    expect(repository.loadEvents()).toHaveLength(1);
  });

  it("notifies listeners after each point until they unsubscribe", () => {
    const repository = createLocalPointsRepository(memoryStorage());
    const listener = vi.fn();
    const unsubscribe = repository.subscribe(listener);
    repository.addEvent(CHILD, "first-time-listening");
    unsubscribe();
    repository.addEvent(CHILD, "first-time-listening");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["not JSON", "{oops"],
    ["not a list", JSON.stringify({ points: 10 })],
    [
      "negative points",
      JSON.stringify([{ childId: CHILD, categoryId: "heart", points: -10, givenAt: NOW }]),
    ],
    [
      "unknown category",
      JSON.stringify([{ childId: CHILD, categoryId: "chores", points: 10, givenAt: NOW }]),
    ],
  ])("starts from an empty journal when stored data is %s", (_, raw) => {
    expect(createLocalPointsRepository(memoryStorage({ [KEY]: raw })).loadEvents()).toEqual([]);
  });

  it("still counts points when storage is missing or failing", () => {
    const failing: KeyValueStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
    };
    for (const storage of [null, failing]) {
      const repository = createLocalPointsRepository(storage);
      repository.addEvent(CHILD, "heart");
      expect(repository.loadEvents()).toHaveLength(1);
    }
  });

  it("refuses an unknown category", () => {
    const repository = createLocalPointsRepository(memoryStorage());
    expect(() => repository.addEvent(CHILD, "chores" as never)).toThrow("Unknown category");
  });
});
