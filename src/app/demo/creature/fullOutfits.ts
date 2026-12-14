import { ACCESSORIES, SLOTS, type Accessory } from "../../../config/game";

/**
 * Outfits with one accessory in every slot, the hat first: one outfit per hat, the other slots taking
 * turns. Also used by the e2e tests, which check them one by one.
 */
export function fullOutfits(): Accessory[][] {
  const [head, ...others] = SLOTS.map(({ id }) => ACCESSORIES.filter(({ slot }) => slot === id));
  return head.map((hat, index) => [
    hat,
    ...others.map((accessories) => accessories[index % accessories.length]),
  ]);
}
