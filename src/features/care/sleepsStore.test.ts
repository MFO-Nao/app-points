import { describe, expect, it, vi } from "vitest";
import { fail, ok, type Result } from "@/data/result";
import type { Sleep, SleepFailure, SleepsChange } from "@/data/sleepsRepository";
import { deferred, fakeClock, settle } from "@/features/sync/testing";
import { asleepOf, createSleepsStore, REFRESH_DELAY_MS } from "./sleepsStore";

const LEA = "lea";
const TOM = "tom";
const CHANGED_AT = "2026-12-17T20:00:00.000Z";
const sleep = (childId: string, asleep: boolean): Sleep => ({
  childId,
  asleep,
  changedAt: CHANGED_AT,
});

function setup() {
  const reads: ReturnType<typeof deferred<Result<Sleep[]>>>[] = [];
  const saves: ReturnType<typeof deferred<Result<Sleep, SleepFailure>>>[] = [];
  let onChange: (change: SleepsChange) => void = () => {};
  const stopWatching = vi.fn();
  const repository = {
    listSleeps: vi.fn(() => {
      const answer = deferred<Result<Sleep[]>>();
      reads.push(answer);
      return answer.promise;
    }),
    setAsleep: vi.fn(() => {
      const answer = deferred<Result<Sleep, SleepFailure>>();
      saves.push(answer);
      return answer.promise;
    }),
    watchSleeps: vi.fn((_familyId: string, listener: (change: SleepsChange) => void) => {
      onChange = listener;
      return stopWatching;
    }),
  };
  const time = fakeClock();
  const store = createSleepsStore({ repository, clock: time.clock });
  return {
    store,
    repository,
    reads,
    saves,
    time,
    stopWatching,
    change: (change: SleepsChange) => onChange(change),
  };
}

/** Loads the sleeps a first time. */
async function loaded(sleeps: Sleep[]) {
  const context = setup();
  void context.store.load(false);
  await settle();
  context.reads[0].resolve(ok(sleeps));
  await settle();
  return context;
}

describe("asleepOf", () => {
  it("tells a creature asleep only once the sleeps are read", () => {
    expect(asleepOf({ status: "loading" }, LEA)).toBe(false);
    expect(asleepOf({ status: "failed", reason: "network" }, LEA)).toBe(false);
    const ready = { status: "ready", sleeps: [sleep(LEA, true), sleep(TOM, false)] } as const;
    expect(asleepOf(ready, LEA)).toBe(true);
    expect(asleepOf(ready, TOM)).toBe(false);
    expect(asleepOf(ready, "zoe")).toBe(false);
  });
});

describe("sleepsStore", () => {
  it("is loading, then shows the sleeps read", async () => {
    const { store } = await loaded([sleep(LEA, true)]);
    expect(store.getState()).toEqual({ status: "ready", sleeps: [sleep(LEA, true)] });
  });

  it("tells why the sleeps could not be read, then reads them again on demand", async () => {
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
    expect(store.getState()).toEqual({ status: "ready", sleeps: [] });
  });

  it("keeps the sleeps on screen when a background read fails", async () => {
    const { store, reads } = await loaded([sleep(LEA, true)]);
    void store.load(true);
    await settle();
    reads[1].resolve(fail("network"));
    await settle();
    expect(asleepOf(store.getState(), LEA)).toBe(true);
  });

  it("reads the sleeps again once a burst of changes on the other phone is over", async () => {
    const { store, reads, time, change } = await loaded([]);
    store.watch("family");
    change("changed");
    await time.advance(REFRESH_DELAY_MS - 1);
    change("changed");
    await time.advance(REFRESH_DELAY_MS);
    expect(reads).toHaveLength(2);
    reads[1].resolve(ok([sleep(LEA, true)]));
    await settle();
    expect(asleepOf(store.getState(), LEA)).toBe(true);
  });

  it("stops watching, and forgets a read on its way", async () => {
    const { store, reads, time, change, stopWatching } = await loaded([]);
    const stop = store.watch("family");
    change("reconnected");
    await time.advance(REFRESH_DELAY_MS);
    stop();
    expect(stopWatching).toHaveBeenCalled();
    reads[1].resolve(ok([sleep(LEA, true)]));
    await settle();
    expect(asleepOf(store.getState(), LEA)).toBe(false);
  });

  it("puts the creature to bed at once, then keeps what was saved", async () => {
    const { store, saves, repository } = await loaded([sleep(TOM, true)]);
    const result = store.setAsleep(LEA, true);
    expect(repository.setAsleep).toHaveBeenCalledWith(LEA, true);
    expect(asleepOf(store.getState(), LEA)).toBe(true);
    saves[0].resolve(ok(sleep(LEA, true)));
    expect(await result).toEqual(ok(sleep(LEA, true)));
    expect(store.getState()).toEqual({
      status: "ready",
      sleeps: [sleep(TOM, true), sleep(LEA, true)],
    });
  });

  it("puts it back as it was when it cannot be saved", async () => {
    const { store, saves } = await loaded([sleep(LEA, true)]);
    const waking = store.setAsleep(LEA, false);
    expect(asleepOf(store.getState(), LEA)).toBe(false);
    saves[0].resolve(fail("network"));
    expect(await waking).toEqual(fail("network"));
    expect(store.getState()).toEqual({ status: "ready", sleeps: [sleep(LEA, true)] });

    // A creature that never slept goes back to having no sleep.
    const bedtime = store.setAsleep(TOM, true);
    saves[1].resolve(fail("unknown"));
    await bedtime;
    expect(asleepOf(store.getState(), TOM)).toBe(false);
  });

  it("reads the sleeps again when the child is gone", async () => {
    const { store, saves, reads } = await loaded([]);
    const result = store.setAsleep(LEA, true);
    saves[0].resolve(fail("gone"));
    await settle();
    reads[1].resolve(ok([]));
    expect(await result).toEqual(fail("gone"));
    expect(store.getState()).toEqual({ status: "ready", sleeps: [] });
  });

  it("never lets an older read undo a change just made", async () => {
    const { store, reads, saves } = await loaded([]);
    void store.load(true);
    await settle();
    const result = store.setAsleep(LEA, true);
    reads[1].resolve(ok([]));
    await settle();
    expect(asleepOf(store.getState(), LEA)).toBe(true);
    saves[0].resolve(ok(sleep(LEA, true)));
    await result;
  });

  it("changes nothing on screen while the sleeps are not read", async () => {
    const { store, saves } = setup();
    const result = store.setAsleep(LEA, true);
    expect(store.getState()).toEqual({ status: "loading" });
    saves[0].resolve(ok(sleep(LEA, true)));
    await result;
    expect(store.getState()).toEqual({ status: "loading" });
  });
});
