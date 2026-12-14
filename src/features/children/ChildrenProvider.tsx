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
  // Only the latest read is shown, and no read sent before an outfit change can undo it.
  const latest = useRef(0);
  // The read whose answer will be shown, for those who wait for an older one.
  const reading = useRef<Promise<boolean>>(Promise.resolve(false));
  // The outfit saves waiting or on their way, chained in the order of the taps.
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const load = useCallback((silent: boolean) => {
    const request = ++latest.current;
    async function run(): Promise<boolean> {
      const result = await childrenRepository.listChildren();
      // Another read has left since, or an outfit change made this one useless.
      if (request !== latest.current) return reading.current === read ? false : reading.current;
      setState((current) => {
        if (result.ok) return { status: "ready", children: result.value };
        // A background read that fails keeps the list on screen.
        return silent && current.status === "ready"
          ? current
          : { status: "failed", reason: result.reason };
      });
      return result.ok;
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
        latest.current++;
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
