import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";

test("home page is in French and titled Éclo", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page).toHaveTitle("Éclo");
});

test("once signed in, home is the creature screen", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("heading", { level: 1, name: "Ma créature" })).toBeAttached();
  await expect(page.getByRole("button", { name: "Donner des points" })).toBeVisible();
});
