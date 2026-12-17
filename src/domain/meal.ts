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

/** A meal as the poops are read from it: when it was eaten, and whether its poop was cleaned. */
export type DigestedMeal = { id: string; childId: string; eatenAt: Date; cleaned: boolean };

/** When the poop of a meal eaten at `eatenAt` appears. */
export function poopAt(eatenAt: Date, delayMinutes: number): Date {
  return new Date(eatenAt.getTime() + delayMinutes * MINUTE_MS);
}

/**
 * The poops a creature shows at `now` (US-40): one for each meal eaten at least `delayMinutes` ago
 * and not cleaned yet, the oldest first. Only the `max` last poops that appeared count: older ones are
 * gone, cleaned or not, so cleaning those shown is always enough. Read from the meals' times, never
 * stored: a poop appears even when no phone is open.
 */
export function visiblePoops<M extends DigestedMeal>(
  meals: readonly M[],
  childId: string,
  now: Date,
  delayMinutes: number,
  max: number,
): M[] {
  return meals
    .filter(
      (meal) =>
        meal.childId === childId && poopAt(meal.eatenAt, delayMinutes).getTime() <= now.getTime(),
    )
    .sort((a, b) => a.eatenAt.getTime() - b.eatenAt.getTime())
    .slice(-max)
    .filter((meal) => !meal.cleaned);
}

/** When the next poop of the creature appears after `now`, or null if none is on its way. */
export function nextPoopAt(
  meals: readonly DigestedMeal[],
  childId: string,
  now: Date,
  delayMinutes: number,
): Date | null {
  let next: Date | null = null;
  for (const meal of meals) {
    if (meal.childId !== childId || meal.cleaned) continue;
    const at = poopAt(meal.eatenAt, delayMinutes);
    if (at.getTime() > now.getTime() && (!next || at.getTime() < next.getTime())) next = at;
  }
  return next;
}
