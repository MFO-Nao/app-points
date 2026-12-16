import type { AccessoryId } from "@/config/game";
import type { Child, ChildrenRepository } from "@/data/childrenRepository";
import type { Result } from "@/data/result";
import { observable, type Observable } from "@/features/sync/observable";
import type { ChildrenState } from "./ChildrenContext";

/** The child's outfit replaced, the other children untouched. */
function withAccessories(
  state: ChildrenState,
  childId: string,
  accessories: AccessoryId[],
): ChildrenState {
  if (state.status !== "ready") return state;
  return {
    status: "ready",
    children: state.children.map((child) =>
      child.id === childId ? { ...child, accessories } : child,
    ),
  };
}

const outfitOf = (state: ChildrenState, childId: string) =>
  state.status === "ready"
    ? state.children.find((child) => child.id === childId)?.accessories
    : undefined;

export type ChildrenSync = Observable<ChildrenState> & {
  /** Reads the list; `silent` keeps the list on screen if the read fails. True once up to date. */
  load(silent: boolean): Promise<boolean>;
  /** Reads the list again without hiding the one on screen. True once the list is up to date. */
  refresh(): Promise<boolean>;
  /** Reads the list again, showing it as loading, for example after a network failure. */
  reload(): void;
  /** Shows a child the parent just added, without reading the whole list again. */
  added(child: Child): void;
  /** Changes what a child wears: shown at once, put back as it was if it cannot be saved. */
  dress(childId: string, accessories: AccessoryId[]): Promise<Result<void>>;
};

/**
 * The family's children, kept in step with the database: the latest read wins, an outfit is shown
 * as soon as it is chosen, and outfits are saved in the order of the taps.
 */
export function createChildrenStore(
  repository: Pick<ChildrenRepository, "listChildren" | "setAccessories">,
): ChildrenSync {
  const store = observable<ChildrenState>({ status: "loading" });
  // Counts the changes made on this phone, so that no read sent before one can undo it.
  let changes = 0;
  // The latest read, the only one shown. Those who wait for an older one get its result.
  let reading: Promise<boolean> = Promise.resolve(false);
  // The outfit saves waiting or on their way, chained in the order of the taps.
  let saving: Promise<unknown> = Promise.resolve();

  function load(silent: boolean): Promise<boolean> {
    async function run(): Promise<boolean> {
      for (;;) {
        // Not before the outfits are saved: the answer could still hold the old ones.
        let saves;
        do {
          saves = saving;
          await saves;
        } while (saves !== saving);
        if (reading !== read) return reading;
        const before = changes;
        const result = await repository.listChildren();
        if (reading !== read) return reading;
        // The list changed here meanwhile: this answer may be older, read again.
        if (before !== changes) continue;
        store.set((current) => {
          if (result.ok) return { status: "ready", children: result.value };
          // A background read that fails keeps the list on screen.
          return silent && current.status === "ready"
            ? current
            : { status: "failed", reason: result.reason };
        });
        return result.ok;
      }
    }
    const read = run();
    reading = read;
    return read;
  }

  function reload() {
    store.set({ status: "loading" });
    void load(false);
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    load,
    refresh: () => load(true),
    reload,
    added(child) {
      // Without a loaded list, the new child alone would hide the others: read them all again.
      const current = store.getState();
      if (current.status !== "ready") return reload();
      changes++;
      store.set({ status: "ready", children: [...current.children, child] });
    },
    async dress(childId, accessories) {
      const before = outfitOf(store.getState(), childId);
      // Shown at once; reads already on their way may still hold the old outfit.
      changes++;
      store.set((current) => withAccessories(current, childId, accessories));
      // Saved one after the other, so the database keeps the last outfit shown.
      const save = saving.then(() => repository.setAccessories(childId, accessories));
      saving = save;
      const result = await save;
      // Not saved: back to the previous outfit, unless another tap has changed it since.
      if (!result.ok && before && outfitOf(store.getState(), childId) === accessories) {
        store.set((current) => withAccessories(current, childId, before));
      }
      return result;
    },
  };
}
