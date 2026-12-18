import { expect, type Page } from "@playwright/test";
import { ACCESSORIES, SLOTS } from "../../src/config/game";
import { openPrepare } from "./prepare";

type Accessory = (typeof ACCESSORIES)[number];

/** The wardrobe's sheet, opened from « ＋ » (US-48). */
export const wardrobe = (page: Page) => page.getByRole("dialog", { name: "Garde-robe" });

/** Opens the wardrobe from « ＋ », unless it is open already, and returns it. */
export async function openWardrobe(page: Page) {
  if (await wardrobe(page).isVisible()) return wardrobe(page);
  const sheet = await openPrepare(page);
  await sheet.getByRole("button", { name: "Garde-robe" }).click();
  await expect(wardrobe(page)).toBeVisible();
  // Settled, so that sizes are measured where the tiles stay: the sheet slides up first.
  await wardrobe(page).evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  return wardrobe(page);
}

export async function closeWardrobe(page: Page) {
  await page.keyboard.press("Escape");
  await expect(wardrobe(page)).toBeHidden();
}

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

/** Opens the wardrobe, then the slot of an accessory, and returns its tile. */
export async function findTile(page: Page, accessory: Accessory) {
  await openWardrobe(page);
  const { label } = SLOTS.find(({ id }) => id === accessory.slot)!;
  const button = slotButtons(page).filter({ hasText: label });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  return tile(page, accessory);
}

/** The « Garde-robe » line of « ＋ », opened then closed again. */
export async function wardrobeLine(page: Page) {
  const sheet = await openPrepare(page);
  return sheet.getByRole("button", { name: "Garde-robe" });
}

/**
 * Checks, slot by slot, that the wardrobe shows these accessories and nothing else, then closes it.
 * Without any, the « Garde-robe » line is greyed and says why.
 */
export async function expectWardrobe(page: Page, accessories: readonly Accessory[]) {
  if (accessories.length === 0) {
    const line = await wardrobeLine(page);
    await expect(line).toHaveAttribute("aria-disabled", "true");
    await expect(line).toHaveAccessibleDescription("Les accessoires arrivent avec les points");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Préparer" })).toBeHidden();
    return;
  }
  await openWardrobe(page);
  const slots = SLOTS.filter(({ id }) => accessories.some(({ slot }) => slot === id));
  await expect(slotButtons(page)).toHaveText(slots.map(({ label }) => label));
  for (const [index, { id }] of slots.entries()) {
    await slotButtons(page).nth(index).click();
    await expect(tiles(page)).toHaveText(
      accessories.filter(({ slot }) => slot === id).map(({ label }) => label),
    );
  }
  await closeWardrobe(page);
}
