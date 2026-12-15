import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import {
  FAMILY_CODE,
  FULL_FAMILY_CODE,
  OTHER_FAMILY_CODE,
  WRONG_CODES_PER_HOUR,
} from "./support/family";

test("a parent without a family is asked to create or join one", async ({ page }) => {
  await signIn(page, { family: null });
  await expect(page.getByRole("button", { name: "Créer notre famille" })).toBeVisible();
  await expect(page.getByRole("button", { name: "J'ai un code" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Réglages" })).toHaveCount(0);
});

test("creating a family shows its code, also found in the settings", async ({ page }) => {
  await signIn(page, { family: null });
  await page.getByRole("button", { name: "Créer notre famille" }).click();

  await expect(page.getByText("Ta famille est créée")).toBeVisible();
  await expect(page.getByTestId("family-code")).toHaveText(FAMILY_CODE);
  await expect(page.getByRole("button", { name: "Partager le code" })).toBeVisible();

  await page.getByRole("button", { name: "Continuer" }).click();
  await page.getByRole("link", { name: "Réglages" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Réglages" })).toBeVisible();
  await expect(page.getByTestId("family-code")).toHaveText(FAMILY_CODE);
  await expect(page.getByTestId("parent-count")).toHaveText(/1 parent pour l'instant/);
});

test("a family created by a lost earlier tap is shown instead of an error", async ({ page }) => {
  await signIn(page, { family: null });
  // The family is created on the server, but the network drops before the app reads it
  // back (supabase-js retries, so every read fails until the parent taps again).
  let creations = 0;
  await page.route("**/rest/v1/rpc/create_family*", async (route) => {
    creations += 1;
    await route.fallback();
  });
  await page.route("**/rest/v1/families*", (route) =>
    creations === 1 ? route.abort("internetdisconnected") : route.fallback(),
  );
  const create = page.getByRole("button", { name: "Créer notre famille" });
  await create.click();
  // After supabase-js's 3 retries, 1 + 2 + 4 seconds apart.
  await expect(page.getByRole("alert").filter({ hasText: /./ })).toHaveText(/Pas de connexion/, {
    timeout: 15_000,
  });

  await create.click();
  await expect(page.getByText("Ta famille est créée")).toBeVisible();
  await expect(page.getByTestId("family-code")).toHaveText(FAMILY_CODE);
});

test("the second parent joins with the code, typed in any case", async ({ page }) => {
  await signIn(page, { family: null });
  await page.getByRole("button", { name: "J'ai un code" }).click();
  await page
    .getByLabel("Code donné par l'autre parent")
    .fill(`${OTHER_FAMILY_CODE.slice(0, 3).toLowerCase()} ${OTHER_FAMILY_CODE.slice(3)}`);
  await page.getByRole("button", { name: "Rejoindre la famille" }).click();

  await expect(page.getByRole("link", { name: "Réglages" })).toBeVisible();
  await page.getByRole("link", { name: "Réglages" }).click();
  await expect(page.getByTestId("family-code")).toHaveText(OTHER_FAMILY_CODE);
  await expect(page.getByTestId("parent-count")).toHaveText("2 parents dans la famille.");
});

test("a wrong, unknown or full family code is explained", async ({ page }) => {
  await signIn(page, { family: null });
  await page.getByRole("button", { name: "J'ai un code" }).click();
  const field = page.getByLabel("Code donné par l'autre parent");
  const join = page.getByRole("button", { name: "Rejoindre la famille" });
  const alert = page.getByRole("alert").filter({ hasText: /./ });

  await field.fill("ABC");
  await join.click();
  await expect(alert).toHaveText(/6 caractères/);

  await field.fill("ZZZZZZ");
  await join.click();
  await expect(alert).toHaveText(/Aucune famille avec ce code/);

  await field.fill(FULL_FAMILY_CODE);
  await join.click();
  await expect(alert).toHaveText(/déjà deux parents/);
  await expect(page.getByRole("link", { name: "Réglages" })).toHaveCount(0);
});

test("after too many wrong codes, the parent is asked to wait an hour", async ({ page }) => {
  await signIn(page, { family: null });
  await page.getByRole("button", { name: "J'ai un code" }).click();
  const field = page.getByLabel("Code donné par l'autre parent");
  const join = page.getByRole("button", { name: "Rejoindre la famille" });
  const alert = page.getByRole("alert").filter({ hasText: /./ });

  for (let i = 0; i < WRONG_CODES_PER_HOUR; i++) {
    await field.fill(i % 2 ? "ZZZZZZ" : "YYYYYY");
    // The same message each time: wait for each answer before the next try.
    await Promise.all([page.waitForResponse("**/rest/v1/rpc/join_family*"), join.click()]);
    await expect(alert).toHaveText(/Aucune famille avec ce code/);
  }

  // Even the right code is refused until the hour is over.
  await field.fill(OTHER_FAMILY_CODE);
  await join.click();
  await expect(alert).toHaveText("Trop d'essais. Réessaie dans une heure.");
  await expect(page.getByRole("link", { name: "Réglages" })).toHaveCount(0);
});

test("a parent with a family goes straight to the children", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("button", { name: "Créer notre famille" })).toHaveCount(0);
  await page.getByRole("link", { name: "Réglages" }).click();
  await expect(page.getByTestId("family-code")).toHaveText(FAMILY_CODE);
  await page.getByRole("link", { name: "Retour à l'accueil" }).click();
  await expect(page.getByRole("link", { name: "Réglages" })).toBeVisible();
});
