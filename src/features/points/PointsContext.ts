"use client";

import { createContext, useContext } from "react";
import type { Gift, PointEvent, PointTotals, UndoFailure } from "@/data/pointsRepository";
import type { DataFailure, Result } from "@/data/result";

export type PointsState =
  | { status: "loading" }
  | { status: "failed"; reason: DataFailure }
  | { status: "ready"; totals: PointTotals };

export type PointsStore = {
  state: PointsState;
  /** Reads the totals again, for example after a network failure. */
  reload(): void;
  /** Records points for a child, and why; once saved, the child's total includes them. */
  give(childId: string, gift: Gift): Promise<Result<PointEvent>>;
  /** Counts points saved here by another way (a mission done, a care) in the child's total. */
  earned(event: Pick<PointEvent, "childId" | "points">): void;
  /** Undoes a point given by mistake; once done, the totals are read again. */
  undo(id: string): Promise<Result<void, UndoFailure>>;
};

/** A child's total: 0 until they get their first points. */
export function totalOf(totals: PointTotals, childId: string): number {
  return totals[childId] ?? 0;
}

/** The family's points, provided by PointsProvider in the parent pages' layout. */
export const PointsContext = createContext<PointsStore | null>(null);

export function usePoints(): PointsStore {
  const store = useContext(PointsContext);
  if (!store) throw new Error("usePoints must be used inside PointsProvider");
  return store;
}
