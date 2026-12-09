/**
 * Wardrobe rules: what a creature wears, from the accessories the child chose and the total of
 * points, and how a tap changes the choice. Pure functions: the accessories come in as a parameter
 * (from src/config/game.ts in the app). Only the choice is stored; unlocks are derived.
 */

import { unlockedAccessories } from "./accessories";

/** An accessory as the wardrobe sees it. Accessories sharing a non-null slot exclude each other. */
export type WardrobeAccessory = {
  readonly id: string;
  readonly threshold: number;
  readonly slot: string | null;
};

/**
 * Accessories the creature wears: chosen and unlocked, in the order of the accessories given.
 * A chosen accessory locked again (a point undone) is not worn, but stays chosen.
 */
export function wornAccessories<A extends WardrobeAccessory>(
  chosen: readonly string[],
  total: number,
  accessories: readonly A[],
): A[] {
  return unlockedAccessories(total, accessories).filter((accessory) =>
    chosen.includes(accessory.id),
  );
}

/**
 * The choice after a tap on an accessory: taken off if chosen, put on otherwise, taking off the
 * other accessories of its slot. Unknown ids are dropped.
 */
export function toggleAccessory<A extends WardrobeAccessory>(
  chosen: readonly string[],
  id: string,
  accessories: readonly A[],
): A["id"][] {
  const known = chosen.filter((other): other is A["id"] =>
    accessories.some((accessory) => accessory.id === other),
  );
  const accessory = accessories.find((candidate) => candidate.id === id);
  if (!accessory) return known;
  if (known.includes(id)) return known.filter((other) => other !== id);
  const sameSlot = (other: string) =>
    accessory.slot !== null &&
    accessories.find((candidate) => candidate.id === other)?.slot === accessory.slot;
  return [...known.filter((other) => !sameSlot(other)), accessory.id];
}
