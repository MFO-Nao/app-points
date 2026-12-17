import { describe, expect, it, vi } from "vitest";
import type { CleanFailure, FeedFailure, Meal, MealsChange } from "@/data/mealsRepository";
import { fail, ok, type Result } from "@/data/result";
import { deferred, fakeClock, settle } from "@/features/sync/testing";
import { createMealsStore, REFRESH_DELAY_MS } from "./mealsStore";

const LEA = "lea";
const meal = (id: string): Meal => ({
  id,
  childId: LEA,
  eatenAt: "2026-12-17T10:00:00.000Z",
  cleanedAt: null,
});
const CLEANED_AT = "2026-12-17T13:00:00.000Z";

function setup() {
  const reads: ReturnType<typeof deferred<Result<Meal[]>>>[] = [];
  let onChange: (change: MealsChange) => void = () => {};
  const stopWatching = vi.fn();
  const repository = {
    listMeals: vi.fn(() => {
      const answer = deferred<Result<Meal[]>>();
      reads.push(answer);
      return answer.promise;
    }),
    feed: vi.fn(async (): Promise<Result<Meal, FeedFailure>> => ok(meal("new"))),
    cleanPoop: vi.fn(async (id: string): Promise<Result<Meal, CleanFailure>> =>
      ok({ ...meal(id), cleanedAt: CLEANED_AT }),
    ),
    watchMeals: vi.fn((_familyId: string, listener: (change: MealsChange) => void) => {
      onChange = listener;
      return stopWatching;
    }),
  };
  const time = fakeClock();
  const store = createMealsStore({ repository, clock: time.clock });
  return {
    store,
    repository,
    reads,
    time,
    stopWatching,
    change: (change: MealsChange) => onChange(change),
  };
}

/** Loads the meals a first time. */
async function loaded(meals: Meal[]) {
  const context = setup();
  void context.store.load(false);
  await settle();
  context.reads[0].resolve(ok(meals));
  await settle();
  return context;
}

const ids = (state: ReturnType<ReturnType<typeof setup>["store"]["getState"]>) =>
  state.status === "ready" ? state.meals.map(({ id }) => id) : state.status;

describe("mealsStore", () => {
  it("is loading, then shows the meals read", async () => {
    const { store } = await loaded([meal("a")]);
    expect(ids(store.getState())).toEqual(["a"]);
  });

  it("tells why the meals could not be read, then reads them again on demand", async () => {
    const { store, reads } = setup();
    void store.load(false);
    await settle();
    reads[0].resolve(fail("network"));
    await settle();
    expect(store.getState()).toEqual({ status: "failed", reason: "network" });

    store.reload();
    expect(store.getState()).toEqual({ status: "loading" });
    await settle();
    reads[1].resolve(ok([]));
    await settle();
    expect(store.getState()).toEqual({ status: "ready", meals: [] });
  });

  it("keeps the meals on screen when a read in the background fails", async () => {
    const { store, reads } = await loaded([meal("a")]);
    void store.load(true);
    await settle();
    reads[1].resolve(fail("unknown"));
    await settle();
    expect(ids(store.getState())).toEqual(["a"]);
  });

  it("reads the meals once after a burst of changes from the other phone", async () => {
    const { store, reads, time, change, repository } = await loaded([]);
    const stop = store.watch("family");
    expect(repository.watchMeals).toHaveBeenCalledWith("family", expect.any(Function));

    change("changed");
    await time.advance(REFRESH_DELAY_MS - 1);
    change("reconnected");
    await time.advance(REFRESH_DELAY_MS);
    expect(reads).toHaveLength(2);
    reads[1].resolve(ok([meal("b")]));
    await settle();
    expect(ids(store.getState())).toEqual(["b"]);
    stop();
  });

  it("stops listening, and forgets a read on its way and a read to come", async () => {
    const { store, reads, time, change, stopWatching } = await loaded([meal("a")]);
    const stop = store.watch("family");
    void store.load(true);
    await settle();
    change("changed");
    stop();
    expect(stopWatching).toHaveBeenCalled();
    reads[1].resolve(ok([]));
    await time.advance(REFRESH_DELAY_MS);
    expect(reads).toHaveLength(2);
    expect(ids(store.getState())).toEqual(["a"]);
  });

  it("adds a meal given here at once, only once even when Realtime brought it", async () => {
    const { store, repository } = await loaded([meal("new"), meal("a")]);
    expect(await store.feed(LEA)).toEqual(ok(meal("new")));
    expect(repository.feed).toHaveBeenCalledWith(LEA);
    expect(ids(store.getState())).toEqual(["new", "a"]);
  });

  it("ignores a read that left before a meal was given", async () => {
    const { store, reads } = await loaded([]);
    void store.load(true);
    await settle();
    await store.feed(LEA);
    reads[1].resolve(ok([]));
    await settle();
    expect(ids(store.getState())).toEqual(["new"]);
  });

  it("keeps a meal given before the meals were read for the read to bring", async () => {
    const { store } = setup();
    await store.feed(LEA);
    expect(store.getState()).toEqual({ status: "loading" });
  });

  it("reads the meals again when the other phone fed the creature first", async () => {
    const { store, repository, reads } = await loaded([]);
    repository.feed.mockResolvedValueOnce(fail("full"));
    const feeding = store.feed(LEA);
    await settle();
    reads[1].resolve(ok([meal("other")]));
    expect(await feeding).toEqual(fail("full"));
    expect(ids(store.getState())).toEqual(["other"]);
  });

  it("changes nothing when the meal could not be given", async () => {
    const { store, repository, reads } = await loaded([meal("a")]);
    repository.feed.mockResolvedValueOnce(fail("network"));
    expect(await store.feed(LEA)).toEqual(fail("network"));
    expect(reads).toHaveLength(1);
    expect(ids(store.getState())).toEqual(["a"]);
  });

  it("marks a poop cleaned at once, once saved", async () => {
    const { store, repository } = await loaded([meal("a"), meal("b")]);
    expect(await store.clean("a")).toEqual(ok({ ...meal("a"), cleanedAt: CLEANED_AT }));
    expect(repository.cleanPoop).toHaveBeenCalledWith("a");
    const state = store.getState();
    expect(state.status === "ready" && state.meals.map(({ cleanedAt }) => cleanedAt)).toEqual([
      CLEANED_AT,
      null,
    ]);
  });

  it.each(["cleaned", "gone"] as const)(
    "reads the meals again when the poop was %s on the other phone",
    async (reason) => {
      const { store, repository, reads } = await loaded([meal("a")]);
      repository.cleanPoop.mockResolvedValueOnce(fail(reason));
      const cleaning = store.clean("a");
      await settle();
      reads[1].resolve(ok([{ ...meal("a"), cleanedAt: CLEANED_AT }]));
      expect(await cleaning).toEqual(fail(reason));
      const state = store.getState();
      expect(state.status === "ready" && state.meals[0].cleanedAt).toBe(CLEANED_AT);
    },
  );

  it("keeps a poop that could not be cleaned", async () => {
    const { store, repository, reads } = await loaded([meal("a")]);
    repository.cleanPoop.mockResolvedValueOnce(fail("network"));
    expect(await store.clean("a")).toEqual(fail("network"));
    expect(reads).toHaveLength(1);
    const state = store.getState();
    expect(state.status === "ready" && state.meals[0].cleanedAt).toBeNull();
  });
});
