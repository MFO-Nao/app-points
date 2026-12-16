"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { childrenRepository } from "@/data/childrenRepository";
import { ChildrenContext } from "./ChildrenContext";
import { createChildrenStore } from "./childrenStore";

/**
 * Loads the family's children once for every parent page, and keeps the list in step: read again
 * when the app comes back to the foreground, so an outfit changed on the other phone shows up.
 * The logic lives in childrenStore, tested without React.
 */
export default function ChildrenProvider({ children }: { children: ReactNode }) {
  const [sync] = useState(() => createChildrenStore(childrenRepository));
  const state = useSyncExternalStore(sync.subscribe, sync.getState, sync.getState);

  useEffect(() => {
    void sync.load(false);
    function onVisible() {
      if (document.visibilityState === "visible") void sync.load(true);
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [sync]);

  const store = useMemo(
    () => ({
      state,
      refresh: sync.refresh,
      reload: sync.reload,
      added: sync.added,
      dress: sync.dress,
    }),
    [state, sync],
  );

  return <ChildrenContext value={store}>{children}</ChildrenContext>;
}
