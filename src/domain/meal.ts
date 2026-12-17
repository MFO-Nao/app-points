/**
 * Rules of a meal (US-39): a creature that has eaten stays full for a while, then is hungry again.
 * Pure functions: the time comes in as a parameter, and being full is read from the last meal's
 * time, set by the database. No gauge goes down: a creature is never « starving », only hungry.
 */

const MINUTE_MS = 60_000;

/** When the creature ate last, or null if it never did. */
export function lastMealAt(meals: readonly { childId: string; eatenAt: Date }[], childId: string) {
  let last: Date | null = null;
  for (const meal of meals) {
    if (meal.childId === childId && (!last || meal.eatenAt.getTime() > last.getTime())) {
      last = meal.eatenAt;
    }
  }
  return last;
}

/** Until when a creature that ate at `eatenAt` stays full. */
export function fullUntil(eatenAt: Date, fullMinutes: number): Date {
  return new Date(eatenAt.getTime() + fullMinutes * MINUTE_MS);
}

/** Whether the creature is still full at `now`: « Nourrir » waits until it is hungry again. */
export function isFull(lastMeal: Date | null, now: Date, fullMinutes: number): boolean {
  return lastMeal !== null && fullUntil(lastMeal, fullMinutes).getTime() > now.getTime();
}
