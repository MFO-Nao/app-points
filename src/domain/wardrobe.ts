/**
 * Wardrobe rules: what a creature wears, from the accessories the child chose and the total of
 * points, what the wardrobe offers, and how a tap changes the choice. Pure functions: slots and
 * accessories come in as parameters (from src/config/game.ts in the app). Only the choice is stored;
 * unlocks are derived.
 */

import { unlockedAccessories } from "./accessories";

/** An accessory as the wardrobe sees it. A creature wears one accessory per slot. */
export type WardrobeAccessory = {
  readonly id: string;
  readonly threshold: number;
  readonly slot: string;
};

/**
 * The accessories chosen, in the order they were chosen. Unknown ids are dropped, and only the last
 * one of each slot is kept: outfits saved before slots existed may hold more.
 */
function chosenAccessories<A extends WardrobeAccessory>(
  chosen: readonly string[],
  accessories: readonly A[],
): A[] {
  return chosen
    .flatMap((id) => accessories.filter((accessory) => accessory.id === id))
    .filter(
      ({ slot }, index, known) => !known.slice(index + 1).some((other) => other.slot === slot),
    );
}

/**
 * Accessories the creature wears: chosen and unlocked, in the order of the accessories given.
 * A chosen accessory locked again (a point undone) is not worn, but stays chosen.
 */
export function wornAccessories<A extends WardrobeAccessory>(
  chosen: readonly string[],
  total: number,
  accessories: readonly A[],
): A[] {
  const known = chosenAccessories(chosen, accessories);
  return unlockedAccessories(total, accessories).filter((accessory) => known.includes(accessory));
}

/**
 * The choice after a tap on an accessory: taken off if chosen, put on otherwise, in place of the
 * other accessory of its slot.
 */
export function toggleAccessory<A extends WardrobeAccessory>(
  chosen: readonly string[],
  id: string,
  accessories: readonly A[],
): A["id"][] {
  const known = chosenAccessories(chosen, accessories);
  const ids = (list: readonly A[]) => list.map((accessory): A["id"] => accessory.id);
  const tapped = accessories.find((accessory) => accessory.id === id);
  if (!tapped) return ids(known);
  if (known.includes(tapped)) return ids(known.filter((accessory) => accessory !== tapped));
  return ids([...known.filter(({ slot }) => slot !== tapped.slot), tapped]);
}

/** What the wardrobe shows: the unlocked accessories of each slot, without the empty slots. */
export function wardrobeSlots<S extends { readonly id: string }, A extends WardrobeAccessory>(
  total: number,
  slots: readonly S[],
  accessories: readonly A[],
): { slot: S; accessories: A[] }[] {
  const unlocked = unlockedAccessories(total, accessories);
  return slots
    .map((slot) => ({ slot, accessories: unlocked.filter((one) => one.slot === slot.id) }))
    .filter((group) => group.accessories.length > 0);
}

/** How many accessories are unlocked, as the « ＋ » sheet tells it: « 1 accessoire », « 3 accessoires ». */
export function accessoriesCountText(count: number): string {
  return `${count} ${count < 2 ? "accessoire" : "accessoires"}`;
}

/**
 * Whether accessories were unlocked since the wardrobe was last opened on this phone (`seen`, the
 * number unlocked then). Never opened on this phone: as soon as one is unlocked.
 */
export function hasNewAccessories(unlocked: number, seen: number | null): boolean {
  return unlocked > (seen ?? 0);
}
