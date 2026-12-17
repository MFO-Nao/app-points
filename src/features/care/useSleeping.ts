"use client";

import { useRef, useState } from "react";
import { SLEEP_MESSAGES } from "./careMessages";
import { useSleeps } from "./SleepsContext";
import { asleepOf } from "./sleepsStore";

/**
 * Putting a child's creature to bed and waking it up (US-41), as often as the child likes. Whether
 * it sleeps is shared: the other phone shows it too. `onChange` runs once it has changed here.
 */
export function useSleeping(childId: string, onChange: (asleep: boolean) => void) {
  const { state, setAsleep } = useSleeps();
  const asleep = asleepOf(state, childId);
  const [error, setError] = useState<string | null>(null);
  // Set at once, unlike state: a quick double tap must not go to bed and wake up at once.
  const changing = useRef(false);

  async function set(next: boolean) {
    if (changing.current || state.status !== "ready") return;
    changing.current = true;
    setError(null);
    // The night falls (or the day comes) at once: the store shows it before it is saved.
    onChange(next);
    const result = await setAsleep(childId, next);
    changing.current = false;
    // Gone with its child: the sleeps read again say so, nothing else to tell.
    if (!result.ok && result.reason !== "gone")
      setError(SLEEP_MESSAGES[result.reason][next ? "bed" : "wake"]);
  }

  return {
    /** The sleeps could be read: the creature can go to bed, or wake up. */
    ready: state.status === "ready",
    asleep,
    error,
    toggle: () => void set(!asleep),
    /** Wakes it up, if it sleeps: before a celebration, for example. */
    wake: () => {
      if (asleep) void set(false);
    },
  };
}
