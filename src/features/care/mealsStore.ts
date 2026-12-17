import type {
  CleanFailure,
  FeedFailure,
  Meal,
  MealsChange,
  MealsRepository,
} from "@/data/mealsRepository";
import type { DataFailure, Result } from "@/data/result";
import { observable, realClock, type Clock, type Observable } from "@/features/sync/observable";

export type MealsState =
  | { status: "loading" }
  | { status: "failed"; reason: DataFailure }
  | { status: "ready"; meals: readonly Meal[] };

/** Changes often come in bursts: read the meals once after the last one. */
export const REFRESH_DELAY_MS = 300;

export type MealsSync = Observable<MealsState> & {
  /** Reads the meals; `silent` keeps them on screen if the read fails. */
  load(silent: boolean): Promise<void>;
  /** Reads the meals again, showing them as loading, for example after a network failure. */
  reload(): void;
  /** Follows the family's meals on every phone; returns a function that stops. */
  watch(familyId: string): () => void;
  /** The meals may have changed: read them again, once a burst of changes is over. */
  changed(change: MealsChange): void;
  /**
   * Feeds a child's creature; once saved, the meal is among the meals. When the database finds it
   * still full (the other phone fed it first), the meals are read again.
   */
  feed(childId: string): Promise<Result<Meal, FeedFailure>>;
  /**
   * Cleans the poop of a meal; once saved, the meal is cleaned. When the database finds it cleaned
   * already, or gone, the meals are read again.
   */
  clean(mealId: string): Promise<Result<Meal, CleanFailure>>;
};

type Options = {
  repository: Pick<MealsRepository, "listMeals" | "feed" | "cleanPoop" | "watchMeals">;
  clock?: Clock;
};

/**
 * The family's meals, kept in step with the database, the meals given here and the other parent's
 * phone. Whether a creature is full is not kept here: it is read from its last meal.
 */
export function createMealsStore({ repository, clock = realClock }: Options): MealsSync {
  const store = observable<MealsState>({ status: "loading" });
  // Each read and each meal given here gets a number: an answer is only shown if nothing happened
  // since its request left, so an older read never hides a meal just given.
  let latest = 0;
  let timer: unknown;

  async function load(silent: boolean) {
    const request = ++latest;
    const result = await repository.listMeals();
    if (request !== latest) return;
    if (result.ok) return store.set({ status: "ready", meals: result.value });
    // A background read that fails keeps the meals on screen: the next change will try again.
    store.set((current) =>
      silent && current.status === "ready" ? current : { status: "failed", reason: result.reason },
    );
  }

  /** Changes the meals on screen, when they are there; a read on its way then shows nothing. */
  function update(change: (meals: readonly Meal[]) => readonly Meal[]) {
    latest++;
    store.set((current) =>
      current.status === "ready" ? { status: "ready", meals: change(current.meals) } : current,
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
      const stop = repository.watchMeals(familyId, changed);
      return () => {
        // A read still on its way then shows nothing more.
        latest++;
        clock.clearTimeout(timer);
        stop();
      };
    },
    changed,
    async feed(childId) {
      const result = await repository.feed(childId);
      if (result.ok) {
        const saved = result.value;
        // Realtime may have brought it already.
        update((meals) => [saved, ...meals.filter(({ id }) => id !== saved.id)]);
      } else if (result.reason === "full") {
        // This phone was behind: the other one fed the creature first.
        await load(true);
      }
      return result;
    },
    async clean(mealId) {
      const result = await repository.cleanPoop(mealId);
      if (result.ok) {
        const cleaned = result.value;
        update((meals) => meals.map((meal) => (meal.id === mealId ? cleaned : meal)));
      } else if (result.reason === "cleaned" || result.reason === "gone") {
        // This phone was behind: the other one cleaned it, or the child is gone.
        await load(true);
      }
      return result;
    },
  };
}
