"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { routinesRepository } from "@/data/routinesRepository";
import { useFamily } from "@/features/family/FamilyContext";
import { RoutinesContext } from "./RoutinesContext";
import { createRoutinesStore } from "./routinesStore";

/**
 * Loads the family's routines once for every parent page, adds those saved here, and keeps them
 * in step with the other parent's phone (Realtime) and after the app comes back to the front.
 * The logic lives in routinesStore, tested without React.
 */
export default function RoutinesProvider({ children }: { children: ReactNode }) {
  const family = useFamily();
  const [sync] = useState(() => createRoutinesStore({ repository: routinesRepository }));
  const state = useSyncExternalStore(sync.subscribe, sync.getState, sync.getState);

  useEffect(() => {
    void sync.load(false);
  }, [sync]);

  useEffect(() => {
    const stop = sync.watch(family.id);
    // iOS pauses an app in the background and drops its connection: catch up when it is back.
    const onVisible = () => {
      if (document.visibilityState === "visible") sync.changed("reconnected");
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sync, family.id]);

  const store = useMemo(
    () => ({
      state,
      reload: sync.reload,
      add: sync.add,
      update: sync.update,
      remove: sync.remove,
      tick: sync.tick,
      untick: sync.untick,
    }),
    [state, sync],
  );

  return <RoutinesContext value={store}>{children}</RoutinesContext>;
}
