import type { DataFailure, Result } from "@/data/result";
import type { Sleep, SleepFailure, SleepsChange, SleepsRepository } from "@/data/sleepsRepository";
import { observable, realClock, type Clock, type Observable } from "@/features/sync/observable";

export type SleepsState =
  | { status: "loading" }
  | { status: "failed"; reason: DataFailure }
  | { status: "ready"; sleeps: readonly Sleep[] };

/** Changes often come in bursts: read the sleeps once after the last one. */
export const REFRESH_DELAY_MS = 300;

export type SleepsSync = Observable<SleepsState> & {
  /** Reads the sleeps; `silent` keeps them on screen if the read fails. */
  load(silent: boolean): Promise<void>;
  /** Reads the sleeps again, showing them as loading, for example after a network failure. */
  reload(): void;
  /** Follows the family's sleeps on every phone; returns a function that stops. */
  watch(familyId: string): () => void;
  /** The sleeps may have changed: read them again, once a burst of changes is over. */
  changed(change: SleepsChange): void;
  /**
   * Puts a child's creature to bed, or wakes it up, at once on screen. If it cannot be saved, it
   * goes back as it was; if the child is gone, the sleeps are read again.
   */
  setAsleep(childId: string, asleep: boolean): Promise<Result<Sleep, SleepFailure>>;
};

type Options = {
  repository: Pick<SleepsRepository, "listSleeps" | "setAsleep" | "watchSleeps">;
  clock?: Clock;
};

/** Whether a child's creature sleeps: never while the sleeps are read, or could not be. */
export function asleepOf(state: SleepsState, childId: string): boolean {
  return (
    state.status === "ready" &&
    state.sleeps.some((sleep) => sleep.childId === childId && sleep.asleep)
  );
}

/** The family's sleeps, kept in step with the database, this phone and the other parent's. */
export function createSleepsStore({ repository, clock = realClock }: Options): SleepsSync {
  const store = observable<SleepsState>({ status: "loading" });
  // Each read and each change made here gets a number: an answer is only shown if nothing
  // happened since its request left, so an older read never undoes a change just made.
  let latest = 0;
  let timer: unknown;

  async function load(silent: boolean) {
    const request = ++latest;
    const result = await repository.listSleeps();
    if (request !== latest) return;
    if (result.ok) return store.set({ status: "ready", sleeps: result.value });
    // A background read that fails keeps the sleeps on screen: the next change will try again.
    store.set((current) =>
      silent && current.status === "ready" ? current : { status: "failed", reason: result.reason },
    );
  }

  /** Puts a child's sleep on screen (none: the child never slept); a read on its way shows nothing. */
  function put(childId: string, sleep: Sleep | undefined) {
    latest++;
    store.set((current) => {
      if (current.status !== "ready") return current;
      const others = current.sleeps.filter((other) => other.childId !== childId);
      return { status: "ready", sleeps: sleep ? [...others, sleep] : others };
    });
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
      const stop = repository.watchSleeps(familyId, changed);
      return () => {
        // A read still on its way then shows nothing more.
        latest++;
        clock.clearTimeout(timer);
        stop();
      };
    },
    changed,
    async setAsleep(childId, asleep) {
      const current = store.getState();
      const before =
        current.status === "ready"
          ? current.sleeps.find((sleep) => sleep.childId === childId)
          : undefined;
      // At once: the night falls (or the day comes) under the child's finger.
      put(childId, { childId, asleep, changedAt: before?.changedAt ?? "" });
      const result = await repository.setAsleep(childId, asleep);
      if (result.ok) put(childId, result.value);
      else if (result.reason === "gone") await load(true);
      else put(childId, before);
      return result;
    },
  };
}
