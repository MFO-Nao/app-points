import type {
  Gift,
  PointEvent,
  PointsChange,
  PointsRepository,
  UndoFailure,
} from "@/data/pointsRepository";
import type { Result } from "@/data/result";
import { observable, realClock, type Clock, type Observable } from "@/features/sync/observable";
import type { PointsState } from "./PointsContext";

/** Changes often come in bursts: read the totals once after the last one. */
export const REFRESH_DELAY_MS = 300;

/** How long to wait before reading the children again when they could not be read. */
export const RETRY_DELAY_MS = 5000;

export type PointsSync = Observable<PointsState> & {
  /** Reads the totals; `silent` keeps them on screen if the read fails. */
  load(silent: boolean): Promise<void>;
  /** Reads the totals again, showing them as loading, for example after a network failure. */
  reload(): void;
  /**
   * Follows the family's points on every phone; returns a function that stops.
   * The app also calls `changed` itself when it comes back to the front.
   */
  watch(familyId: string): () => void;
  /** The points may have changed: read them again, once a burst of changes is over. */
  changed(change: PointsChange): void;
  /** Records points for a child, and why; once saved, the child's total includes them. */
  give(childId: string, gift: Gift): Promise<Result<PointEvent>>;
  /** Counts points saved here by another way (a mission done) in the child's total. */
  earned(event: Pick<PointEvent, "childId" | "points">): void;
  /** Undoes a point given by mistake; once done, the totals are read again. */
  undo(id: string): Promise<Result<void, UndoFailure>>;
};

type Options = {
  repository: Pick<PointsRepository, "listTotals" | "givePoints" | "undoPoint" | "watchPoints">;
  /** Reads the children again; true once they are up to date. */
  refreshChildren: () => Promise<boolean>;
  clock?: Clock;
};

/**
 * Each child's total, kept in step with the database, the points given here and the other
 * parent's phone. When points may have gone, the children are read first: erased children then
 * leave the screen instead of going back to their egg.
 */
export function createPointsStore({
  repository,
  refreshChildren,
  clock = realClock,
}: Options): PointsSync {
  const store = observable<PointsState>({ status: "loading" });
  // Each read and each point given here gets a number: an answer is only shown if nothing
  // happened since its request left, so an older read never hides newer points.
  let latest = 0;
  let timer: unknown;
  // Counts the reasons to read the children first, to notice one that comes while they are read.
  let childrenDue = 0;
  // Bumped when watching stops: a read still on its way then does nothing more.
  let watching = 0;

  async function load(silent: boolean) {
    const request = ++latest;
    const result = await repository.listTotals();
    if (request !== latest) return;
    if (result.ok) return store.set({ status: "ready", totals: result.value });
    // A background read that fails keeps the totals on screen: the next change will try again.
    store.set((current) =>
      silent && current.status === "ready" ? current : { status: "failed", reason: result.reason },
    );
  }

  function schedule(delay: number) {
    clock.clearTimeout(timer);
    timer = clock.setTimeout(() => void read(), delay);
  }

  async function read() {
    const session = watching;
    if (childrenDue > 0) {
      const due = childrenDue;
      const upToDate = await refreshChildren();
      if (session !== watching) return;
      // Without the children, lower totals could be wrong: keep those on screen and try again.
      if (!upToDate) return schedule(RETRY_DELAY_MS);
      // More points went meanwhile: another read is already scheduled, children first again.
      if (due !== childrenDue) return;
      childrenDue = 0;
    }
    await load(true);
  }

  /** Counts points just saved here, in a child's total. */
  function earned({ childId, points }: Pick<PointEvent, "childId" | "points">) {
    // Reads already on their way may not include these points: their answers are ignored.
    latest++;
    store.set((current) =>
      current.status === "ready"
        ? {
            status: "ready",
            totals: { ...current.totals, [childId]: (current.totals[childId] ?? 0) + points },
          }
        : current,
    );
  }

  function changed(change: PointsChange) {
    // Only new points are sure to come without anything erased.
    if (change !== "given") childrenDue++;
    schedule(REFRESH_DELAY_MS);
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
      const stop = repository.watchPoints(familyId, changed);
      return () => {
        // As if nothing was heard: a new watch starts afresh.
        watching++;
        childrenDue = 0;
        clock.clearTimeout(timer);
        stop();
      };
    },
    changed,
    async give(childId, gift) {
      const result = await repository.givePoints(childId, gift);
      if (result.ok) earned(result.value);
      return result;
    },
    earned,
    async undo(id) {
      const result = await repository.undoPoint(id);
      // The database knows how many points the undone line was worth: read the totals again.
      if (result.ok) await load(true);
      return result;
    },
  };
}
