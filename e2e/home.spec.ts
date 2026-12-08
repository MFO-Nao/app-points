import { expect, test } from "@playwright/test";

test("home page is the creature screen, in French", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1, name: "Ma créature" })).toBeAttached();
  await expect(page.getByRole("button", { name: "Donner des points" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page).toHaveTitle("Éclo");
});
