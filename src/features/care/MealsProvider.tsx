"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { mealsRepository } from "@/data/mealsRepository";
import { useFamily } from "@/features/family/FamilyContext";
import { MealsContext } from "./MealsContext";
import { createMealsStore } from "./mealsStore";

/**
 * Loads the family's meals once for every parent page, adds those given here, and keeps them in
 * step with the other parent's phone (Realtime) and after the app comes back to the front.
 * The logic lives in mealsStore, tested without React.
 */
export default function MealsProvider({ children }: { children: ReactNode }) {
  const family = useFamily();
  const [sync] = useState(() => createMealsStore({ repository: mealsRepository }));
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
    () => ({ state, reload: sync.reload, feed: sync.feed, clean: sync.clean }),
    [state, sync],
  );

  return <MealsContext value={store}>{children}</MealsContext>;
}
