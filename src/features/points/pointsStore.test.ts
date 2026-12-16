import { describe, expect, it, vi } from "vitest";
import type { PointEvent, PointsChange, PointTotals } from "@/data/pointsRepository";
import { fail, ok, type Result } from "@/data/result";
import { deferred, fakeClock, settle } from "@/features/sync/testing";
import { createPointsStore, REFRESH_DELAY_MS, RETRY_DELAY_MS } from "./pointsStore";

const GIFT = { points: 3, reason: "A rangé" };
const event = (childId: string, points: number) =>
  ({ id: "e1", childId, points, reason: GIFT.reason, givenBy: "me", givenAt: "" }) as PointEvent;

function setup() {
  const reads: ReturnType<typeof deferred<Result<PointTotals>>>[] = [];
  const childrenReads: ReturnType<typeof deferred<boolean>>[] = [];
  const order: string[] = [];
  let onChange: (change: PointsChange) => void = () => {};
  const stopWatching = vi.fn();
  const repository = {
    listTotals: vi.fn(() => {
      order.push("points");
      const answer = deferred<Result<PointTotals>>();
      reads.push(answer);
      return answer.promise;
    }),
    givePoints: vi.fn(async (childId: string): Promise<Result<PointEvent>> =>
      ok(event(childId, GIFT.points)),
    ),
    undoPoint: vi.fn(async (): Promise<Result<void, "too-late" | "network" | "unknown">> =>
      ok(undefined),
    ),
    watchPoints: vi.fn((_familyId: string, listener: (change: PointsChange) => void) => {
      onChange = listener;
      return stopWatching;
    }),
  };
  const refreshChildren = vi.fn(() => {
    order.push("children");
    const answer = deferred<boolean>();
    childrenReads.push(answer);
    return answer.promise;
  });
  const time = fakeClock();
  const store = createPointsStore({ repository, refreshChildren, clock: time.clock });
  return {
    store,
    repository,
    reads,
    childrenReads,
    order,
    time,
    stopWatching,
    change: (change: PointsChange) => onChange(change),
  };
}

/** Loads the totals a first time. */
async function loaded(totals: PointTotals) {
  const context = setup();
  void context.store.load(false);
  await settle();
  context.reads[0].resolve(ok(totals));
  await settle();
  return context;
}

describe("pointsStore", () => {
  it("loads the totals, and shows a failed first read", async () => {
    const { store, reads } = setup();
    void store.load(false);
    await settle();
    reads[0].resolve(fail("network"));
    await settle();
    expect(store.getState()).toEqual({ status: "failed", reason: "network" });
    store.reload();
    expect(store.getState()).toEqual({ status: "loading" });
    await settle();
    reads[1].resolve(ok({ lea: 12 }));
    await settle();
    expect(store.getState()).toEqual({ status: "ready", totals: { lea: 12 } });
  });

  it("never lets an older answer hide newer points", async () => {
    const { store, reads } = await loaded({ lea: 12 });
    void store.load(true);
    await settle();
    // Given here while the read is on its way: its answer may not count them.
    await store.give("lea", GIFT);
    expect(store.getState()).toEqual({ status: "ready", totals: { lea: 15 } });
    reads[1].resolve(ok({ lea: 12 }));
    await settle();
    expect(store.getState()).toEqual({ status: "ready", totals: { lea: 15 } });
  });

  it("adds points given here to a child without any yet, and nothing before the totals are read", async () => {
    const { store } = await loaded({});
    await store.give("tom", GIFT);
    expect(store.getState()).toEqual({ status: "ready", totals: { tom: 3 } });

    const unread = setup();
    await unread.store.give("tom", GIFT);
    expect(unread.store.getState()).toEqual({ status: "loading" });
  });

  it("keeps the totals when points cannot be given", async () => {
    const { store, repository } = await loaded({ lea: 12 });
    repository.givePoints.mockResolvedValueOnce(fail("network"));
    expect(await store.give("lea", GIFT)).toEqual(fail("network"));
    expect(store.getState()).toEqual({ status: "ready", totals: { lea: 12 } });
  });

  it("reads the totals again once a point is undone, and only then", async () => {
    const { store, reads, repository } = await loaded({ lea: 15 });
    const undone = store.undo("e1");
    await settle();
    reads[1].resolve(ok({ lea: 12 }));
    expect(await undone).toEqual(ok(undefined));
    expect(store.getState()).toEqual({ status: "ready", totals: { lea: 12 } });

    repository.undoPoint.mockResolvedValueOnce(fail("too-late"));
    expect(await store.undo("e1")).toEqual(fail("too-late"));
    expect(reads).toHaveLength(2);
  });

  it("reads once after a burst of new points, without the children", async () => {
    const { store, reads, order, time, change } = await loaded({ lea: 12 });
    store.watch("family");
    change("given");
    await time.advance(REFRESH_DELAY_MS - 1);
    change("given");
    await time.advance(REFRESH_DELAY_MS - 1);
    expect(reads).toHaveLength(1);
    await time.advance(1);
    expect(reads).toHaveLength(2);
    expect(order).toEqual(["points", "points"]);
  });

  it("reads the children before the totals when points may have gone", async () => {
    const { store, reads, childrenReads, order, time, change } = await loaded({ lea: 12 });
    store.watch("family");
    change("removed");
    await time.advance(REFRESH_DELAY_MS);
    expect(order).toEqual(["points", "children"]);
    childrenReads[0].resolve(true);
    await settle();
    expect(order).toEqual(["points", "children", "points"]);
    reads[1].resolve(ok({}));
    await settle();
    expect(store.getState()).toEqual({ status: "ready", totals: {} });
  });

  it("keeps the totals on screen when a background read fails", async () => {
    const { store, reads, childrenReads, time, change } = await loaded({ lea: 12 });
    store.watch("family");
    change("reconnected");
    await time.advance(REFRESH_DELAY_MS);
    childrenReads[0].resolve(true);
    await settle();
    reads[1].resolve(fail("network"));
    await settle();
    expect(store.getState()).toEqual({ status: "ready", totals: { lea: 12 } });
  });

  it("tries the children again later when they cannot be read, keeping the totals", async () => {
    const { store, childrenReads, order, time, change } = await loaded({ lea: 12 });
    store.watch("family");
    change("removed");
    await time.advance(REFRESH_DELAY_MS);
    childrenReads[0].resolve(false);
    await settle();
    expect(order).toEqual(["points", "children"]);
    await time.advance(RETRY_DELAY_MS - 1);
    expect(childrenReads).toHaveLength(1);
    await time.advance(1);
    expect(childrenReads).toHaveLength(2);
    expect(store.getState()).toEqual({ status: "ready", totals: { lea: 12 } });
  });

  it("reads the children again first when more points go while they are read", async () => {
    const { store, childrenReads, order, time, change } = await loaded({ lea: 12 });
    store.watch("family");
    change("removed");
    await time.advance(REFRESH_DELAY_MS);
    change("removed");
    childrenReads[0].resolve(true);
    await settle();
    // Not the totals yet: another read, children first, is on its way.
    expect(order).toEqual(["points", "children"]);
    await time.advance(REFRESH_DELAY_MS);
    childrenReads[1].resolve(true);
    await settle();
    expect(order).toEqual(["points", "children", "children", "points"]);
  });

  it("stops: no timer left, and a read on its way does nothing more", async () => {
    const { store, childrenReads, order, time, change, stopWatching } = await loaded({ lea: 12 });
    const stop = store.watch("family");
    change("given");
    stop();
    expect(stopWatching).toHaveBeenCalledOnce();
    expect(time.pending()).toBe(0);

    const again = store.watch("family");
    change("removed");
    await time.advance(REFRESH_DELAY_MS);
    again();
    childrenReads[0].resolve(true);
    await settle();
    expect(order).toEqual(["points", "children"]);
  });
});
