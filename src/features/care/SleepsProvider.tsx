"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { sleepsRepository } from "@/data/sleepsRepository";
import { useFamily } from "@/features/family/FamilyContext";
import { SleepsContext } from "./SleepsContext";
import { createSleepsStore } from "./sleepsStore";

/**
 * Loads the family's sleeps once for every parent page, changes them here at once, and keeps them in
 * step with the other parent's phone (Realtime) and after the app comes back to the front.
 * The logic lives in sleepsStore, tested without React.
 */
export default function SleepsProvider({ children }: { children: ReactNode }) {
  const family = useFamily();
  const [sync] = useState(() => createSleepsStore({ repository: sleepsRepository }));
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
    () => ({ state, reload: sync.reload, setAsleep: sync.setAsleep }),
    [state, sync],
  );

  return <SleepsContext value={store}>{children}</SleepsContext>;
}
