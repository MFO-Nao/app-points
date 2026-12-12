import { expect, test } from "@playwright/test";
import { ACCESSORIES, SPECIES } from "../src/config/game";

test("the demo page shows the accessories, and no creature until a species is picked", async ({
  page,
}) => {
  const response = await page.goto("/demo/creature");
  expect(response?.ok()).toBe(true);
  for (const { label, threshold } of ACCESSORIES) {
    await expect(page.getByText(`${label} · ${threshold} pts`)).toBeVisible();
  }
  await expect(page.getByRole("radio")).toHaveCount(SPECIES.length);
  await expect(page.locator("svg[data-species]")).toHaveCount(0);
});
