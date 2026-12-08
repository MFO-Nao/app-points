import { expect, test } from "@playwright/test";

const COLORS = ["menthe", "lavande", "corail", "ciel", "soleil", "rose"];
const STAGES = ["œuf", "bébé", "petit", "grand", "adulte"];

test("demo page shows every creature stage in every color", async ({ page }) => {
  const response = await page.goto("/demo/creature");
  expect(response?.ok()).toBe(true);

  await expect(page.getByRole("img", { name: /^Créature / })).toHaveCount(30);
  for (const color of COLORS) {
    for (const stage of STAGES) {
      await expect(
        page.getByRole("img", { name: `Créature ${color}, stade ${stage}`, exact: true }),
      ).toBeVisible();
    }
  }
});
