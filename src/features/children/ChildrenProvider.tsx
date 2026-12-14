"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AccessoryId } from "@/config/game";
import { childrenRepository, type Child } from "@/data/childrenRepository";
import { ChildrenContext, type ChildrenState } from "./ChildrenContext";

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

/**
 * Loads the family's children once for every parent page, and keeps the list in step: read again
 * when the app comes back to the foreground, so an outfit changed on the other phone shows up.
 */
export default function ChildrenProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ChildrenState>({ status: "loading" });
  // Counts the changes made on this phone, so that no read sent before one can undo it.
  const changes = useRef(0);
  // The latest read, the only one shown. Those who wait for an older one get its result.
  const reading = useRef<Promise<boolean>>(Promise.resolve(false));
  // The outfit saves waiting or on their way, chained in the order of the taps.
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback((silent: boolean) => {
    async function run(): Promise<boolean> {
      for (;;) {
        // Not before the outfits are saved: the answer could still hold the old ones.
        let saves;
        do {
          saves = saving.current;
          await saves;
        } while (saves !== saving.current);
        if (reading.current !== read) return reading.current;
        const before = changes.current;
        const result = await childrenRepository.listChildren();
        if (reading.current !== read) return reading.current;
        // The list changed here meanwhile: this answer may be older, read again.
        if (before !== changes.current) continue;
        setState((current) => {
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
    reading.current = read;
    return read;
  }, []);

  useEffect(() => {
    void load(false);
    function onVisible() {
      if (document.visibilityState === "visible") void load(true);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  const store = useMemo(
    () => ({
      state,
      refresh,
      reload() {
        setState({ status: "loading" });
        void load(false);
      },
      added(child: Child) {
        // Without a loaded list, the new child alone would hide the others: read them all again.
        if (state.status !== "ready") {
          setState({ status: "loading" });
          void load(false);
          return;
        }
        changes.current++;
        setState((current) =>
          current.status === "ready"
            ? { status: "ready", children: [...current.children, child] }
            : current,
        );
      },
      async dress(childId: string, accessories: AccessoryId[]) {
        const before =
          state.status === "ready"
            ? state.children.find((child) => child.id === childId)?.accessories
            : undefined;
        // Shown at once; reads already on their way may still hold the old outfit.
        changes.current++;
        setState((current) => withAccessories(current, childId, accessories));
        // Saved one after the other, so the database keeps the last outfit shown.
        const save = saving.current.then(() =>
          childrenRepository.setAccessories(childId, accessories),
        );
        saving.current = save;
        const result = await save;
        if (!result.ok && before) {
          // Not saved: back to the previous outfit, unless another tap has changed it since.
          setState((current) => {
            const now =
              current.status === "ready"
                ? current.children.find((child) => child.id === childId)?.accessories
                : undefined;
            return now === accessories ? withAccessories(current, childId, before) : current;
          });
        }
        return result;
      },
    }),
    [state, load, refresh],
  );

  return <ChildrenContext value={store}>{children}</ChildrenContext>;
}
