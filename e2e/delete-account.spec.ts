import { expect, test, type Page } from "@playwright/test";
import { signIn, TEST_EMAIL, VALID_CODE } from "./support/auth";
import { LEA } from "./support/children";
import { EXISTING_FAMILY } from "./support/family";
import { gate } from "./support/gate";

const word = (page: Page) => page.getByLabel("Écris SUPPRIMER pour confirmer");
const remove = (page: Page) => page.getByRole("button", { name: "Supprimer mon compte" });
const alert = (page: Page) => page.getByRole("main").getByRole("alert");

async function openDeletion(page: Page) {
  await page.getByRole("link", { name: "Réglages", exact: true }).click();
  await page.getByRole("link", { name: /^Supprimer mon compte/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Supprimer mon compte" })).toBeVisible();
}

test("a parent alone deletes everything, and is signed out for good", async ({ page }) => {
  const fake = await signIn(page, { family: { ...EXISTING_FAMILY, parentCount: 1 } });
  // Like Supabase Auth: the session of a deleted account is unknown.
  await page.route("**/auth/v1/logout*", (route) =>
    route.fulfill({
      status: 403,
      json: { code: 403, error_code: "session_not_found", msg: "Session not found" },
    }),
  );
  await openDeletion(page);
  await expect(page.getByText(/avec ta famille, tous les enfants et leurs points/)).toBeVisible();
  await expect(page.getByText(/restent à l'autre parent/)).toHaveCount(0);
  await expect(page.getByText(/C'est immédiat et définitif/)).toBeVisible();

  await word(page).fill("supprimer");
  await remove(page).click();

  await expect(page.getByText("Ton compte est supprimé.")).toBeVisible();
  await expect(page.getByLabel("Ton adresse e-mail")).toBeVisible();
  expect(fake.account.deletions).toBe(1);
  await expect(page).toHaveURL(/\/$/);

  await page.reload();
  await expect(page.getByLabel("Ton adresse e-mail")).toBeVisible();
  await expect(page.getByText("Ton compte est supprimé.")).toHaveCount(0);

  // The same address starts again from nothing.
  await page.getByLabel("Ton adresse e-mail").fill(TEST_EMAIL);
  await page.getByRole("button", { name: "Recevoir un code" }).click();
  await page.getByLabel("Code reçu par e-mail").fill(VALID_CODE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("button", { name: "Créer notre famille" })).toBeVisible();
});

test("with another parent, the children stay with them, unless the family is reset first", async ({
  page,
}) => {
  await signIn(page);
  await openDeletion(page);
  await expect(page.getByText(/restent à l'autre parent, même les points que tu/)).toBeVisible();
  await page.getByRole("link", { name: "remettre à zéro" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Remettre à zéro" })).toBeVisible();
});

test("nothing is deleted without the word", async ({ page }) => {
  const fake = await signIn(page);
  await openDeletion(page);
  for (const typed of ["", "EFFACER"]) {
    await word(page).fill(typed);
    await remove(page).click();
    await expect(alert(page)).toHaveText("Rien n'a changé : écris d'abord SUPPRIMER.");
  }
  // Nor does a word typed, then left there, wait for the next visit.
  await word(page).fill("SUPPRIMER");
  await page.getByRole("link", { name: "Retour aux réglages" }).click();
  await page.getByRole("link", { name: /^Supprimer mon compte/ }).click();
  await expect(word(page)).toHaveValue("");
  expect(fake.account.deletions).toBe(0);
});

test("a failure is explained, the parent stays signed in and can try again", async ({ page }) => {
  const fake = await signIn(page);
  let failing = true;
  const answer = gate();
  await page.route("**/rest/v1/rpc/delete_account*", async (route) => {
    if (!failing) return route.fallback();
    await answer.opened;
    await route.abort("internetdisconnected");
  });
  await openDeletion(page);
  await word(page).fill("SUPPRIMER");
  await remove(page).click();
  await expect(page.getByRole("button", { name: "Suppression…" })).toBeDisabled();
  answer.open();
  await expect(alert(page)).toHaveText(/Pas de connexion/);
  expect(fake.account.deletions).toBe(0);

  failing = false;
  await remove(page).click();
  await expect(page.getByText("Ton compte est supprimé.")).toBeVisible();
});

test("points given by a parent who left are kept in the history", async ({ page }) => {
  await signIn(page, { points: [{ child_id: LEA.id, points: 12, given_by: null }] });
  await page.getByRole("link", { name: /^Léa,/ }).click();
  await page.getByRole("link", { name: "Historique" }).click();
  const row = page.getByRole("list", { name: "Points de Léa" }).getByRole("listitem");
  await expect(row).toContainText("+12");
  await expect(row).toContainText("Un parent");
});
