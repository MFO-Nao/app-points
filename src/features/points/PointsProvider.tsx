"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { pointsRepository } from "@/data/pointsRepository";
import { useChildren } from "@/features/children/ChildrenContext";
import { useFamily } from "@/features/family/FamilyContext";
import { PointsContext } from "./PointsContext";
import { createPointsStore } from "./pointsStore";

/**
 * Loads each child's total once for every parent page, adds the points given here, and keeps the
 * totals in step with the other parent's phone (Realtime) and after the app comes back to the front.
 * The logic lives in pointsStore, tested without React.
 */
export default function PointsProvider({ children }: { children: ReactNode }) {
  const family = useFamily();
  const { refresh: refreshChildren } = useChildren();
  const [sync] = useState(() =>
    createPointsStore({ repository: pointsRepository, refreshChildren }),
  );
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
    () => ({ state, reload: sync.reload, give: sync.give, earned: sync.earned, undo: sync.undo }),
    [state, sync],
  );

  return <PointsContext value={store}>{children}</PointsContext>;
}
