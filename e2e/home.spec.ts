import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";

test("home page is in French and titled Éclo", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page).toHaveTitle("Éclo");
});

test("once signed in, home lists the family's children with their creature", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("heading", { level: 1, name: "Éclo" })).toBeVisible();
  const lea = page.getByRole("link", { name: /^Léa/ });
  await expect(lea).toBeVisible();
  await expect(lea.getByRole("img", { name: "Créature menthe, stade œuf" })).toBeVisible();
});
