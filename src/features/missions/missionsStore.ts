import type {
  CompleteFailure,
  LaunchFailure,
  RelaunchFailure,
  Mission,
  MissionsChange,
  MissionsRepository,
  NewMission,
} from "@/data/missionsRepository";
import type { PointEvent } from "@/data/pointsRepository";
import type { DataFailure, Result } from "@/data/result";
import { observable, realClock, type Clock, type Observable } from "@/features/sync/observable";

export type MissionsState =
  | { status: "loading" }
  | { status: "failed"; reason: DataFailure }
  | { status: "ready"; missions: readonly Mission[] };

/** Changes often come in bursts: read the missions once after the last one. */
export const REFRESH_DELAY_MS = 300;

export type MissionsSync = Observable<MissionsState> & {
  /** Reads the missions; `silent` keeps them on screen if the read fails. */
  load(silent: boolean): Promise<void>;
  /** Reads the missions again, showing them as loading, for example after a network failure. */
  reload(): void;
  /** Follows the family's missions on every phone; returns a function that stops. */
  watch(familyId: string): () => void;
  /** The missions may have changed: read them again, once a burst of changes is over. */
  changed(change: MissionsChange): void;
  /** Launches a mission for a child; once saved, it is among the missions. */
  launch(childId: string, mission: NewMission): Promise<Result<Mission, LaunchFailure>>;
  /**
   * Gives a running mission's points; once saved, the mission is done. When the database finds it
   * done, over or withdrawn on the other phone, the missions are read again.
   */
  complete(id: string): Promise<Result<PointEvent, CompleteFailure>>;
  /** Starts an expired mission again; when the other phone was ahead, the missions are read again. */
  relaunch(id: string): Promise<Result<Mission, RelaunchFailure>>;
  /** Withdraws (or closes) a mission; once done, it has left the missions. */
  withdraw(id: string): Promise<Result<void>>;
};

type Options = {
  repository: Pick<
    MissionsRepository,
    | "listMissions"
    | "launchMission"
    | "completeMission"
    | "relaunchMission"
    | "withdrawMission"
    | "watchMissions"
  >;
  clock?: Clock;
};

/**
 * The family's missions, kept in step with the database, the missions launched here and the other
 * parent's phone. Whether a mission still runs is not kept here: it is read from its end.
 */
export function createMissionsStore({ repository, clock = realClock }: Options): MissionsSync {
  const store = observable<MissionsState>({ status: "loading" });
  // Each read and each change made here gets a number: an answer is only shown if nothing
  // happened since its request left, so an older read never brings back a withdrawn mission.
  let latest = 0;
  let timer: unknown;

  async function load(silent: boolean) {
    const request = ++latest;
    const result = await repository.listMissions();
    if (request !== latest) return;
    if (result.ok) return store.set({ status: "ready", missions: result.value });
    // A background read that fails keeps the missions on screen: the next change will try again.
    store.set((current) =>
      silent && current.status === "ready" ? current : { status: "failed", reason: result.reason },
    );
  }

  /** Changes the missions on screen, when they are there. */
  function update(change: (missions: readonly Mission[]) => readonly Mission[]) {
    latest++;
    store.set((current) =>
      current.status === "ready"
        ? { status: "ready", missions: change(current.missions) }
        : current,
    );
  }

  function changed() {
    clock.clearTimeout(timer);
    timer = clock.setTimeout(() => void load(true), REFRESH_DELAY_MS);
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    load,
    reload() {
      store.set({ status: "loading" });
      void load(false);
    },
    watch(familyId) {
      const stop = repository.watchMissions(familyId, changed);
      return () => {
        // A read still on its way then shows nothing more.
        latest++;
        clock.clearTimeout(timer);
        stop();
      };
    },
    changed,
    async launch(childId, mission) {
      const result = await repository.launchMission(childId, mission);
      if (result.ok) {
        const saved = result.value;
        // Realtime may have brought it already.
        update((missions) => [saved, ...missions.filter(({ id }) => id !== saved.id)]);
      }
      return result;
    },
    async complete(id) {
      const result = await repository.completeMission(id);
      if (result.ok) {
        update((missions) =>
          missions.map((mission) => (mission.id === id ? { ...mission, done: true } : mission)),
        );
      } else if (result.reason !== "network" && result.reason !== "unknown") {
        // This phone was behind: the other one did it, withdrew it, or its time is over.
        await load(true);
      }
      return result;
    },
    async relaunch(id) {
      const result = await repository.relaunchMission(id);
      if (result.ok) {
        const started = result.value;
        update((missions) => missions.map((mission) => (mission.id === id ? started : mission)));
      } else if (["done", "gone", "running"].includes(result.reason)) {
        // This phone was behind: the other one did, closed or relaunched it.
        await load(true);
      }
      return result;
    },
    async withdraw(id) {
      const result = await repository.withdrawMission(id);
      if (result.ok) update((missions) => missions.filter((mission) => mission.id !== id));
      return result;
    },
  };
}
