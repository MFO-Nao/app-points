import { describe, expect, it, vi } from "vitest";
import type {
  CompleteFailure,
  LaunchFailure,
  Mission,
  MissionsChange,
  RelaunchFailure,
} from "@/data/missionsRepository";
import type { PointEvent } from "@/data/pointsRepository";
import { fail, ok, type Result } from "@/data/result";
import { deferred, fakeClock, settle } from "@/features/sync/testing";
import { createMissionsStore, REFRESH_DELAY_MS } from "./missionsStore";

const LEA = "lea";
const NEW = { title: "Ranger ta chambre", points: 20, durationMinutes: 60 };
const mission = (id: string): Mission => ({
  id,
  childId: LEA,
  ...NEW,
  createdAt: "2026-12-16T10:00:00.000Z",
  endsAt: "2026-12-16T11:00:00.000Z",
  done: false,
});
const reward = (missionId: string): PointEvent => ({
  id: `reward-${missionId}`,
  childId: LEA,
  categoryId: "mission",
  reason: NEW.title,
  points: NEW.points,
  givenBy: "alice",
  givenAt: "2026-12-16T10:30:00.000Z",
});

function setup() {
  const reads: ReturnType<typeof deferred<Result<Mission[]>>>[] = [];
  let onChange: (change: MissionsChange) => void = () => {};
  const stopWatching = vi.fn();
  const repository = {
    listMissions: vi.fn(() => {
      const answer = deferred<Result<Mission[]>>();
      reads.push(answer);
      return answer.promise;
    }),
    launchMission: vi.fn(async (): Promise<Result<Mission, LaunchFailure>> => ok(mission("new"))),
    completeMission: vi.fn(async (id: string): Promise<Result<PointEvent, CompleteFailure>> =>
      ok(reward(id)),
    ),
    relaunchMission: vi.fn(async (id: string): Promise<Result<Mission, RelaunchFailure>> =>
      ok({
        ...mission(id),
        createdAt: "2026-12-16T12:00:00.000Z",
        endsAt: "2026-12-16T13:00:00.000Z",
      }),
    ),
    withdrawMission: vi.fn(async (): Promise<Result<void>> => ok(undefined)),
    watchMissions: vi.fn((_familyId: string, listener: (change: MissionsChange) => void) => {
      onChange = listener;
      return stopWatching;
    }),
  };
  const time = fakeClock();
  const store = createMissionsStore({ repository, clock: time.clock });
  return {
    store,
    repository,
    reads,
    time,
    stopWatching,
    change: (change: MissionsChange) => onChange(change),
  };
}

/** Loads the missions a first time. */
async function loaded(missions: Mission[]) {
  const context = setup();
  void context.store.load(false);
  await settle();
  context.reads[0].resolve(ok(missions));
  await settle();
  return context;
}

const ids = (state: ReturnType<ReturnType<typeof setup>["store"]["getState"]>) =>
  state.status === "ready" ? state.missions.map(({ id }) => id) : state.status;

describe("missionsStore", () => {
  it("is loading, then shows the missions read", async () => {
    const { store } = await loaded([mission("a")]);
    expect(ids(store.getState())).toEqual(["a"]);
  });

  it("tells why the missions could not be read, then reads them again on demand", async () => {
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
    expect(store.getState()).toEqual({ status: "ready", missions: [] });
  });

  it("keeps the missions on screen when a read in the background fails", async () => {
    const { store, reads } = await loaded([mission("a")]);
    void store.load(true);
    await settle();
    reads[1].resolve(fail("unknown"));
    await settle();
    expect(ids(store.getState())).toEqual(["a"]);
  });

  it("reads the missions once after a burst of changes from the other phone", async () => {
    const { store, reads, time, change, repository } = await loaded([]);
    const stop = store.watch("family");
    expect(repository.watchMissions).toHaveBeenCalledWith("family", expect.any(Function));

    change("changed");
    await time.advance(REFRESH_DELAY_MS - 1);
    change("reconnected");
    await time.advance(REFRESH_DELAY_MS);
    expect(reads).toHaveLength(2);
    reads[1].resolve(ok([mission("b")]));
    await settle();
    expect(ids(store.getState())).toEqual(["b"]);
    stop();
  });

  it("stops listening, and forgets a read on its way and a read to come", async () => {
    const { store, reads, time, change, stopWatching } = await loaded([mission("a")]);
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

  it("adds a mission launched here at once, only once even when Realtime brought it", async () => {
    const { store, repository } = await loaded([mission("new"), mission("a")]);
    expect(await store.launch(LEA, NEW)).toEqual(ok(mission("new")));
    expect(repository.launchMission).toHaveBeenCalledWith(LEA, NEW);
    expect(ids(store.getState())).toEqual(["new", "a"]);
  });

  it("ignores a read that left before a mission was launched", async () => {
    const { store, reads } = await loaded([]);
    void store.load(true);
    await settle();
    await store.launch(LEA, NEW);
    reads[1].resolve(ok([]));
    await settle();
    expect(ids(store.getState())).toEqual(["new"]);
  });

  it("changes nothing when a mission could not be launched", async () => {
    const { store, repository } = await loaded([mission("a")]);
    repository.launchMission.mockResolvedValueOnce(fail("too-many"));
    expect(await store.launch(LEA, NEW)).toEqual(fail("too-many"));
    expect(ids(store.getState())).toEqual(["a"]);
  });

  it("keeps a mission launched before the missions were read for the read to bring", async () => {
    const { store } = setup();
    await store.launch(LEA, NEW);
    expect(store.getState()).toEqual({ status: "loading" });
  });

  it("takes a withdrawn mission away at once", async () => {
    const { store, repository } = await loaded([mission("a"), mission("b")]);
    expect(await store.withdraw("a")).toEqual(ok(undefined));
    expect(repository.withdrawMission).toHaveBeenCalledWith("a");
    expect(ids(store.getState())).toEqual(["b"]);
  });

  it("keeps a mission that could not be withdrawn", async () => {
    const { store, repository } = await loaded([mission("a")]);
    repository.withdrawMission.mockResolvedValueOnce(fail("network"));
    expect(await store.withdraw("a")).toEqual(fail("network"));
    expect(ids(store.getState())).toEqual(["a"]);
  });

  it("marks a mission done once its points are saved", async () => {
    const { store, repository } = await loaded([mission("a"), mission("b")]);
    expect(await store.complete("a")).toEqual(ok(reward("a")));
    expect(repository.completeMission).toHaveBeenCalledWith("a");
    const state = store.getState();
    expect(state.status === "ready" && state.missions.map(({ id, done }) => [id, done])).toEqual([
      ["a", true],
      ["b", false],
    ]);
  });

  it("keeps the mission running when its points could not be sent", async () => {
    const { store, repository, reads } = await loaded([mission("a")]);
    repository.completeMission.mockResolvedValueOnce(fail("network"));
    expect(await store.complete("a")).toEqual(fail("network"));
    expect(store.getState()).toEqual({ status: "ready", missions: [mission("a")] });
    expect(reads).toHaveLength(1);
  });

  it.each(["done", "expired", "gone"] as const)(
    "reads the missions again when the other phone was ahead (%s)",
    async (reason) => {
      const { store, repository, reads } = await loaded([mission("a")]);
      repository.completeMission.mockResolvedValueOnce(fail(reason));
      const result = store.complete("a");
      await settle();
      reads[1].resolve(ok([]));
      expect(await result).toEqual(fail(reason));
      expect(ids(store.getState())).toEqual([]);
    },
  );

  it("starts a relaunched mission again at once", async () => {
    const { store, repository } = await loaded([mission("a"), mission("b")]);
    const result = await store.relaunch("a");
    expect(result.ok).toBe(true);
    expect(repository.relaunchMission).toHaveBeenCalledWith("a");
    const state = store.getState();
    expect(
      state.status === "ready" && state.missions.map(({ id, endsAt }) => [id, endsAt]),
    ).toEqual([
      ["a", "2026-12-16T13:00:00.000Z"],
      ["b", mission("b").endsAt],
    ]);
  });

  it.each(["network", "too-many"] as const)(
    "leaves a mission that could not be relaunched as it was (%s)",
    async (reason) => {
      const { store, repository, reads } = await loaded([mission("a")]);
      repository.relaunchMission.mockResolvedValueOnce(fail(reason));
      expect(await store.relaunch("a")).toEqual(fail(reason));
      expect(store.getState()).toEqual({ status: "ready", missions: [mission("a")] });
      expect(reads).toHaveLength(1);
    },
  );

  it.each(["done", "gone", "running"] as const)(
    "reads the missions again when the other phone was ahead (%s)",
    async (reason) => {
      const { store, repository, reads } = await loaded([mission("a")]);
      repository.relaunchMission.mockResolvedValueOnce(fail(reason));
      const result = store.relaunch("a");
      await settle();
      reads[1].resolve(ok([]));
      expect(await result).toEqual(fail(reason));
      expect(ids(store.getState())).toEqual([]);
    },
  );
});
