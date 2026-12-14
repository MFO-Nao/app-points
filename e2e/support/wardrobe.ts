import { expect, type Page } from "@playwright/test";
import { ACCESSORIES, SLOTS } from "../../src/config/game";

type Accessory = (typeof ACCESSORIES)[number];

/** The buttons of the slots shown in the wardrobe. */
export const slotButtons = (page: Page) =>
  page.getByRole("group", { name: "Accessoires" }).getByRole("button");
/** The accessories of the open slot. */
export const tiles = (page: Page) =>
  page.getByRole("list", { name: "Accessoires de Léa" }).getByRole("button");
export const tile = (page: Page, { label }: Accessory) =>
  page
    .getByRole("list", { name: "Accessoires de Léa" })
    .getByRole("button", { name: label, exact: true });

/** Opens the slot of an accessory, then returns its tile. */
export async function findTile(page: Page, accessory: Accessory) {
  const { label } = SLOTS.find(({ id }) => id === accessory.slot)!;
  const button = slotButtons(page).filter({ hasText: label });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  return tile(page, accessory);
}

/** Checks, slot by slot, that the wardrobe shows these accessories and nothing else. */
export async function expectWardrobe(page: Page, accessories: readonly Accessory[]) {
  const slots = SLOTS.filter(({ id }) => accessories.some(({ slot }) => slot === id));
  await expect(slotButtons(page)).toHaveText(slots.map(({ label }) => label));
  for (const [index, { id }] of slots.entries()) {
    await slotButtons(page).nth(index).click();
    await expect(tiles(page)).toHaveText(
      accessories.filter(({ slot }) => slot === id).map(({ label }) => label),
    );
  }
}
