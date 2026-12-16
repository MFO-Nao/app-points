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
  // Once React has drawn the page: the missions' demo mission shows in the browser only.
  await expect(page.getByRole("region", { name: "Mission", exact: true })).toBeVisible();
  // Its creature is the only one: the species wait to be picked.
  const species = page.getByRole("region", { name: "Espèces" });
  await expect(species.locator("svg[data-species]")).toHaveCount(0);
  await expect(page.locator("svg[data-species]")).toHaveCount(1);
});
