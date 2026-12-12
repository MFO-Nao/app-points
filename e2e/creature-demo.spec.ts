import { expect, test } from "@playwright/test";

const COLORS = ["menthe", "lavande", "corail", "ciel", "soleil", "rose"];
const STAGES = ["œuf", "bébé", "petit", "grand", "adulte"];

test("demo page shows every creature stage in every color", async ({ page }) => {
  const response = await page.goto("/demo/creature");
  expect(response?.ok()).toBe(true);

  // Creatures without a species: 30 plain creatures and a cracked egg per color, then the 4 stages after the egg for each
  // accessory and the full outfit.
  await expect(page.locator("svg[data-stage]:not([data-species])")).toHaveCount(30 + 6 + 7 * 4);
  for (const color of COLORS) {
    for (const stage of STAGES) {
      await expect(
        page.getByRole("img", { name: `Créature ${color}, stade ${stage}`, exact: true }),
      ).toBeVisible();
    }
    await expect(
      page.getByRole("img", {
        name: `Créature ${color}, stade œuf, œuf qui va bientôt éclore`,
        exact: true,
      }),
    ).toBeVisible();
  }
});
