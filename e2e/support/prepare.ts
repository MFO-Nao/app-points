import { expect, type Page } from "@playwright/test";

/** Opens « ＋ », the sheet of what the parent prepares (US-47); returns it. */
export async function openPrepare(page: Page) {
  await page.getByRole("button", { name: /^Préparer/ }).click();
  const sheet = page.getByRole("dialog", { name: "Préparer" });
  await expect(sheet).toBeVisible();
  // Settled, so that a tap lands where the line will stay: the sheet slides up first.
  await sheet.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  return sheet;
}
