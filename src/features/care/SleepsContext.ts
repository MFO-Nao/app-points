"use client";

import { createContext, useContext } from "react";
import type { Result } from "@/data/result";
import type { Sleep, SleepFailure } from "@/data/sleepsRepository";
import type { SleepsState } from "./sleepsStore";

export type SleepsStore = {
  state: SleepsState;
  /** Reads the sleeps again, for example after a network failure. */
  reload(): void;
  /** Puts a child's creature to bed, or wakes it up, at once on screen. */
  setAsleep(childId: string, asleep: boolean): Promise<Result<Sleep, SleepFailure>>;
};

/** The family's sleeps, provided by SleepsProvider in the parent pages' layout. */
export const SleepsContext = createContext<SleepsStore | null>(null);

export function useSleeps(): SleepsStore {
  const store = useContext(SleepsContext);
  if (!store) throw new Error("useSleeps must be used inside SleepsProvider");
  return store;
}
