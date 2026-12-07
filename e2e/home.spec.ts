import { expect, test } from "@playwright/test";

// Placeholder until the "give points" journey exists (US-05 / US-10).
// Proves the end-to-end pipeline runs locally and in CI.
test("home page loads", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.locator("main")).toBeVisible();
});
