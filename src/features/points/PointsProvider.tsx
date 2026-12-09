"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CategoryId } from "@/config/game";
import { browserStorage, forgetLocalPoints } from "@/data/legacyLocalPoints";
import { pointsRepository } from "@/data/pointsRepository";
import { PointsContext, type PointsState } from "./PointsContext";

/** Loads each child's total once for every parent page, and adds the points given here. */
export default function PointsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PointsState>({ status: "loading" });

  const load = useCallback(async () => {
    const result = await pointsRepository.listTotals();
    setState(
      result.ok
        ? { status: "ready", totals: result.value }
        : { status: "failed", reason: result.reason },
    );
  }, []);

  useEffect(() => {
    forgetLocalPoints(browserStorage());
    // Reading the totals is a network call: its result arrives after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const store = useMemo(
    () => ({
      state,
      reload() {
        setState({ status: "loading" });
        void load();
      },
      async give(childId: string, categoryId: CategoryId) {
        const result = await pointsRepository.givePoints(childId, categoryId);
        if (result.ok) {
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
    }),
    [state, load],
  );

  return <PointsContext value={store}>{children}</PointsContext>;
}
