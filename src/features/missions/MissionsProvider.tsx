"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { missionsRepository } from "@/data/missionsRepository";
import { useFamily } from "@/features/family/FamilyContext";
import { MissionsContext } from "./MissionsContext";
import { createMissionsStore } from "./missionsStore";

/**
 * Loads the family's missions once for every parent page, adds those launched here, and keeps them
 * in step with the other parent's phone (Realtime) and after the app comes back to the front.
 * The logic lives in missionsStore, tested without React.
 */
export default function MissionsProvider({ children }: { children: ReactNode }) {
  const family = useFamily();
  const [sync] = useState(() => createMissionsStore({ repository: missionsRepository }));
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
      launch: sync.launch,
      complete: sync.complete,
      relaunch: sync.relaunch,
      withdraw: sync.withdraw,
    }),
    [state, sync],
  );

  return <MissionsContext value={store}>{children}</MissionsContext>;
}
