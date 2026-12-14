"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { browserStorage } from "@/data/browserStorage";
import { forgetLocalPoints } from "@/data/legacyLocalPoints";
import { pointsRepository, type Gift, type PointsChange } from "@/data/pointsRepository";
import { useChildren } from "@/features/children/ChildrenContext";
import { useFamily } from "@/features/family/FamilyContext";
import { PointsContext, type PointsState } from "./PointsContext";

/** Changes often come in bursts: read the totals once after the last one. */
const REFRESH_DELAY_MS = 300;

/** How long to wait before reading the children again when they could not be read. */
const RETRY_DELAY_MS = 5000;

/**
 * Loads each child's total once for every parent page, adds the points given here, and keeps the
 * totals in step with the other parent's phone (Realtime) and after the app comes back to the front.
 */
export default function PointsProvider({ children }: { children: ReactNode }) {
  const family = useFamily();
  const { refresh: refreshChildren } = useChildren();
  const [state, setState] = useState<PointsState>({ status: "loading" });
  // Each read and each point given here gets a number: an answer is only shown if nothing
  // happened since its request left, so an older read never hides newer points.
  const latest = useRef(0);

  const load = useCallback(async (silent: boolean) => {
    const request = ++latest.current;
    const result = await pointsRepository.listTotals();
    if (request !== latest.current) return;
    if (result.ok) return setState({ status: "ready", totals: result.value });
    // A background read that fails keeps the totals on screen: the next change will try again.
    setState((current) =>
      silent && current.status === "ready" ? current : { status: "failed", reason: result.reason },
    );
  }, []);

  useEffect(() => {
    forgetLocalPoints(browserStorage());
    // Reading the totals is a network call: its result arrives after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false);
  }, [load]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    // Points may have gone because the other parent started over. The children are then read first,
    // so that erased ones leave the screen instead of going back to their egg.
    // Counts the reasons to do so, to notice one that comes while they are being read.
    let childrenDue = 0;
    function schedule(delay: number) {
      clearTimeout(timer);
      timer = setTimeout(() => void read(), delay);
    }
    async function read() {
      if (childrenDue > 0) {
        const due = childrenDue;
        const upToDate = await refreshChildren();
        if (stopped) return;
        // Without the children, lower totals could be wrong: keep those on screen and try again.
        if (!upToDate) return schedule(RETRY_DELAY_MS);
        // More points went meanwhile: another read is already scheduled, children first again.
        if (due !== childrenDue) return;
        childrenDue = 0;
      }
      await load(true);
    }
    const refresh = (change: PointsChange) => {
      // Only new points are sure to come without anything erased.
      if (change !== "given") childrenDue++;
      schedule(REFRESH_DELAY_MS);
    };
    // iOS pauses an app in the background and drops its connection: catch up when it is back.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh("reconnected");
    };
    const stop = pointsRepository.watchPoints(family.id, refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [family.id, load, refreshChildren]);

  const store = useMemo(
    () => ({
      state,
      reload() {
        setState({ status: "loading" });
        void load(false);
      },
      async give(childId: string, gift: Gift) {
        const result = await pointsRepository.givePoints(childId, gift);
        if (result.ok) {
          // Reads already on their way may not include these points: their answers are ignored.
          latest.current++;
          const { points } = result.value;
          setState((current) =>
            current.status === "ready"
              ? {
                  status: "ready",
                  totals: { ...current.totals, [childId]: (current.totals[childId] ?? 0) + points },
                }
              : current,
          );
        }
        return result;
      },
      async undo(id: string) {
        const result = await pointsRepository.undoPoint(id);
        // The database knows how many points the undone line was worth: read the totals again.
        if (result.ok) await load(true);
        return result;
      },
    }),
    [state, load],
  );

  return <PointsContext value={store}>{children}</PointsContext>;
}
