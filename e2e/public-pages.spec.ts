import { expect, test } from "@playwright/test";

// The stores and their reviewers open these pages without an account (ADR 0039).

test("the privacy policy reads without signing in, and leads to the deletion page", async ({
  page,
}) => {
  const response = await page.goto("/confidentialite");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Politique de confidentialité");
  for (const title of ["Ce qui est gardé", "Qui les traite", "Tes droits"]) {
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  }
  await page.getByRole("link", { name: "Supprimer mon compte" }).click();
  await expect(page).toHaveURL(/\/suppression-compte$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Supprimer mon compte Éclo");
});

test("the deletion page explains how to do it without the app", async ({ page }) => {
  const response = await page.goto("/suppression-compte");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { name: "Sans l'app" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connecte-toi sur le web" })).toHaveAttribute(
    "href",
    "/",
  );
  await expect(page.getByRole("link", { name: "Supprimer mon compte" })).toHaveAttribute(
    "href",
    "/reglages/suppression-compte",
  );
});
