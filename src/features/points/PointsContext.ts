"use client";

import { createContext, useContext } from "react";
import type { CategoryId } from "@/config/game";
import type {
  PointEvent,
  PointsFailure,
  PointsResult,
  PointTotals,
  UndoResult,
} from "@/data/pointsRepository";

export type PointsState =
  | { status: "loading" }
  | { status: "failed"; reason: PointsFailure }
  | { status: "ready"; totals: PointTotals };

export type PointsStore = {
  state: PointsState;
  /** Reads the totals again, for example after a network failure. */
  reload(): void;
  /** Records points for a child; once saved, the child's total includes them. */
  give(childId: string, categoryId: CategoryId): Promise<PointsResult<PointEvent>>;
  /** Undoes a point given by mistake; once done, the totals are read again. */
  undo(id: string): Promise<UndoResult>;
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
