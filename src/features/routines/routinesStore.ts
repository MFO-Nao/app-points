import type { DataFailure, Result } from "@/data/result";
import type {
  Routine,
  RoutineDraft,
  RoutinesChange,
  RoutinesRepository,
  SaveFailure,
} from "@/data/routinesRepository";
import { observable, realClock, type Clock, type Observable } from "@/features/sync/observable";

export type RoutinesState =
  | { status: "loading" }
  | { status: "failed"; reason: DataFailure }
  | { status: "ready"; routines: readonly Routine[] };

/** Changes often come in bursts: read the routines once after the last one. */
export const REFRESH_DELAY_MS = 300;

export type RoutinesSync = Observable<RoutinesState> & {
  /** Reads the routines; `silent` keeps them on screen if the read fails. */
  load(silent: boolean): Promise<void>;
  /** Reads the routines again, showing them as loading, for example after a network failure. */
  reload(): void;
  /** Follows the family's routines on every phone; returns a function that stops. */
  watch(familyId: string): () => void;
  /** The routines may have changed: read them again, once a burst of changes is over. */
  changed(change: RoutinesChange): void;
  /** Adds a routine for a child; once saved, it is among the routines. */
  add(childId: string, routine: RoutineDraft): Promise<Result<Routine, SaveFailure>>;
  /** Changes a routine; one deleted on the other phone leaves the routines. */
  update(id: string, routine: RoutineDraft): Promise<Result<Routine, SaveFailure>>;
  /** Deletes a routine; once done, it has left the routines. */
  remove(id: string): Promise<Result<void>>;
};

type Options = {
  repository: Pick<
    RoutinesRepository,
    "listRoutines" | "addRoutine" | "updateRoutine" | "deleteRoutine" | "watchRoutines"
  >;
  clock?: Clock;
};

/**
 * The family's routines, kept in step with the database, the routines saved here and the other
 * parent's phone.
 */
export function createRoutinesStore({ repository, clock = realClock }: Options): RoutinesSync {
  const store = observable<RoutinesState>({ status: "loading" });
  // Each read and each change made here gets a number: an answer is only shown if nothing
  // happened since its request left, so an older read never brings back a deleted routine.
  let latest = 0;
  let timer: unknown;

  async function load(silent: boolean) {
    const request = ++latest;
    const result = await repository.listRoutines();
    if (request !== latest) return;
    if (result.ok) return store.set({ status: "ready", routines: result.value });
    // A background read that fails keeps the routines on screen: the next change will try again.
    store.set((current) =>
      silent && current.status === "ready" ? current : { status: "failed", reason: result.reason },
    );
  }

  /** Changes the routines on screen, when they are there. */
  function update(change: (routines: readonly Routine[]) => readonly Routine[]) {
    latest++;
    store.set((current) =>
      current.status === "ready"
        ? { status: "ready", routines: change(current.routines) }
        : current,
    );
  }

  function changed() {
    clock.clearTimeout(timer);
    timer = clock.setTimeout(() => void load(true), REFRESH_DELAY_MS);
  }

  const without = (id: string) => (routines: readonly Routine[]) =>
    routines.filter((routine) => routine.id !== id);

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    load,
    reload() {
      store.set({ status: "loading" });
      void load(false);
    },
    watch(familyId) {
      const stop = repository.watchRoutines(familyId, changed);
      return () => {
        // A read still on its way then shows nothing more.
        latest++;
        clock.clearTimeout(timer);
        stop();
      };
    },
    changed,
    async add(childId, routine) {
      const result = await repository.addRoutine(childId, routine);
      if (result.ok) {
        const saved = result.value;
        // Realtime may have brought it already.
        update((routines) => [...without(saved.id)(routines), saved]);
      }
      return result;
    },
    async update(id, routine) {
      const result = await repository.updateRoutine(id, routine);
      if (result.ok) {
        const saved = result.value;
        update((routines) => routines.map((current) => (current.id === id ? saved : current)));
      } else if (result.reason === "gone") {
        update(without(id));
      }
      return result;
    },
    async remove(id) {
      const result = await repository.deleteRoutine(id);
      if (result.ok) update(without(id));
      return result;
    },
  };
}
