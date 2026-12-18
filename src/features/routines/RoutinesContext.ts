"use client";

import { createContext, useContext } from "react";
import type { Result } from "@/data/result";
import type {
  Routine,
  RoutineDraft,
  RoutineTick,
  SaveFailure,
  TickFailure,
  UntickFailure,
} from "@/data/routinesRepository";
import type { PointEvent } from "@/data/pointsRepository";
import type { RoutinesState } from "./routinesStore";

export type RoutinesStore = {
  state: RoutinesState;
  /** Reads the routines again, for example after a network failure. */
  reload(): void;
  add(childId: string, routine: RoutineDraft): Promise<Result<Routine, SaveFailure>>;
  update(id: string, routine: RoutineDraft): Promise<Result<Routine, SaveFailure>>;
  remove(id: string): Promise<Result<void>>;
  /** Ticks a gesture at once; it is unticked again if it could not be saved. */
  tick(tick: RoutineTick): Promise<Result<PointEvent | null, TickFailure>>;
  /** Unticks a gesture at once; it is ticked again if it could not be saved. */
  untick(tick: RoutineTick): Promise<Result<void, UntickFailure>>;
};

/** The family's routines, provided by RoutinesProvider in the parent pages' layout. */
export const RoutinesContext = createContext<RoutinesStore | null>(null);

export function useRoutines(): RoutinesStore {
  const store = useContext(RoutinesContext);
  if (!store) throw new Error("useRoutines must be used inside RoutinesProvider");
  return store;
}

/** A child's routines, the earliest prepared first, or none while they are read. */
export function routinesOf(state: RoutinesState, childId: string): readonly Routine[] {
  return state.status === "ready" ? state.routines.filter((r) => r.childId === childId) : [];
}

/** The family's ticks, or none while they are read. */
export function ticksOf(state: RoutinesState): readonly RoutineTick[] {
  return state.status === "ready" ? state.ticks : [];
}
