import { expect, test } from "@playwright/test";
import { fakeSupabaseAuth, signIn, TEST_EMAIL, VALID_CODE } from "./support/auth";

test("a signed-out parent sees the sign-in screen", async ({ page }) => {
  await fakeSupabaseAuth(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Éclo" })).toBeVisible();
  await expect(page.getByLabel("Ton adresse e-mail")).toBeVisible();
  await expect(page.getByRole("button", { name: "Donner des points" })).toHaveCount(0);
});

test("the code field is made for typing a 6-digit code received by e-mail", async ({ page }) => {
  const fake = await fakeSupabaseAuth(page);
  await page.goto("/");
  await page.getByLabel("Ton adresse e-mail").fill(" Parent@Example.com ");
  await page.getByRole("button", { name: "Recevoir un code" }).click();

  await expect(page.getByRole("status")).toContainText("Un code à 6 chiffres a été envoyé");
  expect(fake.codeRequests).toEqual([TEST_EMAIL]);
  const code = page.getByLabel("Code reçu par e-mail");
  await expect(code).toHaveAttribute("inputmode", "numeric");
  await expect(code).toHaveAttribute("autocomplete", "one-time-code");
});

test("typing the code signs in and shows the creature", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("img", { name: /^Créature/ })).toBeVisible();
});

test("a wrong code is explained and does not sign in", async ({ page }) => {
  await fakeSupabaseAuth(page);
  await page.goto("/");
  await page.getByLabel("Ton adresse e-mail").fill(TEST_EMAIL);
  await page.getByRole("button", { name: "Recevoir un code" }).click();
  await page.getByLabel("Code reçu par e-mail").fill("000000");
  await page.getByRole("button", { name: "Se connecter" }).click();

  await expect(page.getByRole("alert").filter({ hasText: /./ })).toHaveText(
    /code est faux ou a expiré/,
  );
  await expect(page.getByRole("button", { name: "Donner des points" })).toHaveCount(0);

  await page.getByLabel("Code reçu par e-mail").fill(VALID_CODE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("button", { name: "Donner des points" })).toBeVisible();
});

test("an invalid e-mail is refused before any request", async ({ page }) => {
  const fake = await fakeSupabaseAuth(page);
  await page.goto("/");
  await page.getByLabel("Ton adresse e-mail").fill("parent");
  await page.getByRole("button", { name: "Recevoir un code" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toHaveText(
    /adresse e-mail ne semble pas valide/,
  );
  expect(fake.codeRequests).toEqual([]);
});

test("the session stays open after the app is closed and reopened", async ({ page, context }) => {
  await signIn(page);
  await page.close();

  const reopened = await context.newPage();
  await fakeSupabaseAuth(reopened);
  await reopened.goto("/");
  await expect(reopened.getByRole("button", { name: "Donner des points" })).toBeVisible();
  await expect(reopened.getByLabel("Ton adresse e-mail")).toHaveCount(0);
});

test("signing out, from the settings, goes back to the sign-in screen", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("button", { name: "Se déconnecter" })).toHaveCount(0);
  await page.getByRole("link", { name: "Réglages" }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByLabel("Ton adresse e-mail")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Ton adresse e-mail")).toBeVisible();
});
