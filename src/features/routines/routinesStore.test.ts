import { describe, expect, it, vi } from "vitest";
import type { PointEvent } from "@/data/pointsRepository";
import { fail, ok, type Result } from "@/data/result";
import type {
  Routine,
  RoutineDraft,
  RoutineTick,
  RoutinesChange,
  SaveFailure,
  TickFailure,
  UntickFailure,
} from "@/data/routinesRepository";
import { deferred, fakeClock, settle } from "@/features/sync/testing";
import { createRoutinesStore, REFRESH_DELAY_MS } from "./routinesStore";

const LEA = "lea";
const DRAFT: RoutineDraft = {
  name: "Routine du soir",
  icon: "moon",
  tasks: ["Dents", "Pyjama"],
  points: 10,
  days: 127,
  startsMinutes: 1140,
  endsMinutes: 1260,
};
const routine = (id: string, name = DRAFT.name): Routine => ({
  id,
  childId: LEA,
  ...DRAFT,
  name,
  tasksChangedAt: "2026-12-18T10:00:00.000Z",
});

const TICK: RoutineTick = { routineId: "a", day: "2026-12-18", taskIndex: 0 };

function setup() {
  const reads: ReturnType<typeof deferred<Result<Routine[]>>>[] = [];
  let onChange: (change: RoutinesChange) => void = () => {};
  const stopWatching = vi.fn();
  const repository = {
    listRoutines: vi.fn(() => {
      const answer = deferred<Result<Routine[]>>();
      reads.push(answer);
      return answer.promise;
    }),
    addRoutine: vi.fn(async (): Promise<Result<Routine, SaveFailure>> => ok(routine("new"))),
    updateRoutine: vi.fn(async (id: string): Promise<Result<Routine, SaveFailure>> =>
      ok(routine(id, "Le soir")),
    ),
    deleteRoutine: vi.fn(async (): Promise<Result<void>> => ok(undefined)),
    listTicks: vi.fn(async (): Promise<Result<RoutineTick[]>> => ok([])),
    tick: vi.fn(async (): Promise<Result<PointEvent | null, TickFailure>> => ok(null)),
    untick: vi.fn(async (): Promise<Result<void, UntickFailure>> => ok(undefined)),
    watchRoutines: vi.fn((_familyId: string, listener: (change: RoutinesChange) => void) => {
      onChange = listener;
      return stopWatching;
    }),
  };
  const time = fakeClock();
  const store = createRoutinesStore({ repository, clock: time.clock });
  return {
    store,
    repository,
    reads,
    time,
    stopWatching,
    change: (change: RoutinesChange) => onChange(change),
  };
}

async function loaded(routines: Routine[]) {
  const context = setup();
  void context.store.load(false);
  await settle();
  context.reads[0].resolve(ok(routines));
  await settle();
  return context;
}

type State = ReturnType<ReturnType<typeof setup>["store"]["getState"]>;
const names = (state: State) =>
  state.status === "ready" ? state.routines.map(({ id, name }) => `${id}:${name}`) : state.status;

describe("routinesStore", () => {
  it("tells why the routines could not be read, then reads them again on demand", async () => {
    const { store, reads } = setup();
    void store.load(false);
    await settle();
    reads[0].resolve(fail("network"));
    await settle();
    expect(store.getState()).toEqual({ status: "failed", reason: "network" });

    store.reload();
    expect(store.getState()).toEqual({ status: "loading" });
    await settle();
    reads[1].resolve(ok([routine("a")]));
    await settle();
    expect(names(store.getState())).toEqual(["a:Routine du soir"]);
  });

  it("keeps the routines on screen when a read in the background fails", async () => {
    const { store, reads } = await loaded([routine("a")]);
    void store.load(true);
    await settle();
    reads[1].resolve(fail("unknown"));
    await settle();
    expect(names(store.getState())).toEqual(["a:Routine du soir"]);
  });

  it("reads the routines once after a burst of changes, and stops when asked", async () => {
    const { store, reads, time, change, repository, stopWatching } = await loaded([]);
    const stop = store.watch("family");
    expect(repository.watchRoutines).toHaveBeenCalledWith("family", expect.any(Function));
    change("changed");
    await time.advance(REFRESH_DELAY_MS - 1);
    change("reconnected");
    await time.advance(REFRESH_DELAY_MS);
    expect(reads).toHaveLength(2);
    reads[1].resolve(ok([routine("b")]));
    await settle();
    expect(names(store.getState())).toEqual(["b:Routine du soir"]);

    change("changed");
    stop();
    expect(stopWatching).toHaveBeenCalled();
    await time.advance(REFRESH_DELAY_MS);
    expect(reads).toHaveLength(2);
  });

  it("adds a routine saved here, once even when Realtime brought it, ignoring older reads", async () => {
    const { store, reads, repository } = await loaded([routine("new"), routine("a")]);
    void store.load(true);
    await settle();
    expect(await store.add(LEA, DRAFT)).toEqual(ok(routine("new")));
    expect(repository.addRoutine).toHaveBeenCalledWith(LEA, DRAFT);
    reads[1].resolve(ok([]));
    await settle();
    expect(names(store.getState())).toEqual(["a:Routine du soir", "new:Routine du soir"]);
  });

  it("keeps the routines as they were when saving fails", async () => {
    const { store, repository } = await loaded([routine("a")]);
    repository.addRoutine.mockResolvedValueOnce(fail("too-many"));
    expect(await store.add(LEA, DRAFT)).toEqual(fail("too-many"));
    repository.deleteRoutine.mockResolvedValueOnce(fail("network"));
    expect(await store.remove("a")).toEqual(fail("network"));
    repository.updateRoutine.mockResolvedValueOnce(fail("network"));
    expect(await store.update("a", DRAFT)).toEqual(fail("network"));
    expect(names(store.getState())).toEqual(["a:Routine du soir"]);
  });

  it("changes a routine in place, and drops one deleted on the other phone", async () => {
    const { store, repository } = await loaded([routine("a"), routine("b")]);
    await store.update("a", { ...DRAFT, name: "Le soir" });
    expect(names(store.getState())).toEqual(["a:Le soir", "b:Routine du soir"]);
    repository.updateRoutine.mockResolvedValueOnce(fail("gone"));
    expect(await store.update("b", DRAFT)).toEqual(fail("gone"));
    expect(names(store.getState())).toEqual(["a:Le soir"]);
  });

  it("removes a deleted routine, and changes nothing before the routines are read", async () => {
    const { store } = await loaded([routine("a")]);
    await store.remove("a");
    expect(names(store.getState())).toEqual([]);

    const fresh = setup();
    await fresh.store.add(LEA, DRAFT);
    await fresh.store.tick(TICK);
    expect(fresh.store.getState()).toEqual({ status: "loading" });
  });

  it("tells a failed read of the ticks", async () => {
    const { store, reads, repository } = setup();
    repository.listTicks.mockResolvedValueOnce(fail("network"));
    void store.load(false);
    await settle();
    reads[0].resolve(ok([routine("a")]));
    await settle();
    expect(store.getState()).toEqual({ status: "failed", reason: "network" });
  });

  it("ticks a gesture at once, and unticks it again when it could not be saved", async () => {
    const { store, repository } = await loaded([routine("a")]);
    const ticks = () => {
      const state = store.getState();
      return state.status === "ready" ? state.ticks : null;
    };
    let answer: (result: Result<PointEvent | null, TickFailure>) => void = () => {};
    repository.tick.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    const ticking = store.tick(TICK);
    expect(ticks()).toEqual([TICK]);
    answer(ok(null));
    expect(await ticking).toEqual(ok(null));
    // Ticked twice (a quick double tap): kept once.
    await store.tick(TICK);
    expect(ticks()).toEqual([TICK]);

    repository.untick.mockResolvedValueOnce(fail("network"));
    expect(await store.untick(TICK)).toEqual(fail("network"));
    expect(ticks()).toEqual([TICK]);
    await store.untick(TICK);
    expect(ticks()).toEqual([]);

    repository.tick.mockResolvedValueOnce(fail("network"));
    expect(await store.tick(TICK)).toEqual(fail("network"));
    expect(ticks()).toEqual([]);
    expect(repository.listRoutines).toHaveBeenCalledTimes(1);
  });

  it("reads again when the gesture is gone on the other phone", async () => {
    const { store, repository, reads } = await loaded([routine("a")]);
    repository.tick.mockResolvedValueOnce(fail("gone"));
    const ticking = store.tick(TICK);
    await settle();
    reads[1].resolve(ok([]));
    expect(await ticking).toEqual(fail("gone"));
    expect(names(store.getState())).toEqual([]);
  });
});
