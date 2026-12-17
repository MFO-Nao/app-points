"use client";

import { useRef, useState } from "react";
import { MEAL_FULL_MINUTES } from "@/config/game";
import type { Meal } from "@/data/mealsRepository";
import { fullUntil, isFull, lastMealAt } from "@/domain/meal";
import { useNow } from "@/features/missions/useNow";
import { FEED_MESSAGES } from "./careMessages";
import { useMeals } from "./MealsContext";

/**
 * Feeding a child's creature: whether it is full, and the meal sent from here. Full is read from
 * the last meal, whichever phone gave it, and ends on its own when the time is over.
 */
export function useFeeding(childId: string, onEaten: (meal: Meal) => void) {
  const { state, reload, feed: feedChild } = useMeals();
  const meals =
    state.status === "ready"
      ? state.meals.map(({ childId, eatenAt }) => ({ childId, eatenAt: new Date(eatenAt) }))
      : [];
  const last = lastMealAt(meals, childId);
  // Read again right when the full time is over, so « Nourrir » comes back on every phone at once.
  const now = useNow(last && fullUntil(last, MEAL_FULL_MINUTES));
  const full = isFull(last, now, MEAL_FULL_MINUTES);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set at once, unlike state: a quick double tap must not feed twice.
  const feeding = useRef(false);

  async function feed() {
    if (feeding.current || full || state.status !== "ready") return;
    feeding.current = true;
    setBusy(true);
    setError(null);
    const result = await feedChild(childId);
    feeding.current = false;
    setBusy(false);
    if (result.ok) return onEaten(result.value);
    // Fed first on the other phone: the meals read again show it full, nothing else to say.
    if (result.reason !== "full") setError(FEED_MESSAGES[result.reason]);
  }

  return {
    /** The meals could be read: the creature can be fed, or is full. */
    ready: state.status === "ready",
    /** The meals could not be read: `reload` tries again. */
    failed: state.status === "failed",
    reload,
    full,
    busy,
    error,
    feed: () => void feed(),
  };
}
