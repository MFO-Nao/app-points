/**
 * Accessory rules: which accessories a total of points unlocks, and which ones a rise of the total
 * just unlocked. Pure functions: the accessories come in as a parameter (from src/config/game.ts
 * in the app). Nothing is stored: unlocks are derived from the total.
 */

/** An accessory unlocked once the total of points is at least its threshold. */
export type AccessoryThreshold = { readonly threshold: number };

function assertWholePoints(value: number, what: string) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${what} must be a whole number of points, 0 or more: ${value}`);
  }
}

/** Accessories unlocked with this total, in the order given. */
export function unlockedAccessories<A extends AccessoryThreshold>(
  total: number,
  accessories: readonly A[],
): A[] {
  assertWholePoints(total, "Total");
  return accessories.filter((accessory) => total >= accessory.threshold);
}

/**
 * Accessories newly unlocked when the total goes from `before` to `after`, by increasing
 * threshold (several at once when points arrive together). Empty if the total did not rise.
 */
export function accessoriesCrossed<A extends AccessoryThreshold>(
  before: number,
  after: number,
  accessories: readonly A[],
): A[] {
  assertWholePoints(before, "Total before");
  assertWholePoints(after, "Total after");
  return accessories
    .filter((accessory) => before < accessory.threshold && accessory.threshold <= after)
    .sort((a, b) => a.threshold - b.threshold);
}
