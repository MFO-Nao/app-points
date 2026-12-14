import { expect, test, type Page } from "@playwright/test";
import { signIn, signInToChild } from "./support/auth";
import { LEA } from "./support/children";
import { EXISTING_FAMILY, FAMILY_CODE } from "./support/family";

const TOM = { ...LEA, id: "00000000-0000-4000-8000-0000000000c2", first_name: "Tom" };
const points = [
  { child_id: LEA.id, points: 12 },
  { child_id: TOM.id, points: 7 },
];
const word = (page: Page) => page.getByLabel("Écris EFFACER pour confirmer");
const erase = (page: Page) => page.getByRole("button", { name: "Tout effacer" });
// In the screen: Next.js keeps a hidden alert of its own outside of it, to announce page titles.
const alert = (page: Page) => page.getByRole("main").getByRole("alert");

async function openReset(page: Page) {
  await page.getByRole("link", { name: "Réglages" }).click();
  await page.getByRole("link", { name: /^Remettre à zéro/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Remettre à zéro" })).toBeVisible();
}

test("a parent erases every child, then starts over in the same family", async ({ page }) => {
  const fake = await signIn(page, { children: [LEA, TOM], points });
  await openReset(page);
  await expect(page.getByText(/\(Léa et Tom\) seront effacés/)).toBeVisible();
  await expect(page.getByText("L'autre parent les perdra aussi.")).toBeVisible();
  await expect(page.getByText("Ton compte et ta famille restent.")).toBeVisible();
  await expect(page.getByText(/C'est définitif/)).toBeVisible();

  // Typed in any case.
  await word(page).fill("effacer");
  await erase(page).click();

  await expect(page.getByText("C'est fait : tout est remis à zéro.")).toBeFocused();
  expect(fake.resets).toBe(1);
  await page.getByRole("link", { name: "Retour à l'accueil" }).click();
  await expect(page.getByText(/Ajoute ton premier enfant/)).toBeVisible();
  await page.getByRole("link", { name: "Réglages" }).click();
  await expect(page.getByTestId("family-code")).toHaveText(FAMILY_CODE);
});

test("nothing is erased without the word", async ({ page }) => {
  const fake = await signIn(page, { children: [LEA, TOM], points });
  await openReset(page);
  for (const typed of ["", "EFFACE", "oui"]) {
    await word(page).fill(typed);
    await erase(page).click();
    await expect(alert(page)).toHaveText("Rien n'a changé : écris d'abord EFFACER.");
    await expect(word(page)).toBeFocused();
  }
  expect(fake.resets).toBe(0);

  await page.getByRole("link", { name: "Retour aux réglages" }).click();
  await page.getByRole("link", { name: "Retour à l'accueil" }).click();
  await expect(page.getByRole("link", { name: /^Léa, .* 12 points/ })).toBeVisible();
});

test("a failure is explained, and the parent can try again", async ({ page }) => {
  const fake = await signIn(page);
  let failing = true;
  await page.route("**/rest/v1/rpc/reset_family*", async (route) => {
    if (!failing) return route.fallback();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.abort("internetdisconnected");
  });
  await openReset(page);
  await word(page).fill("EFFACER");
  await erase(page).click();
  await expect(page.getByRole("button", { name: "Effacement…" })).toBeDisabled();
  await expect(alert(page)).toHaveText(/Pas de connexion/);
  await expect(word(page)).toHaveValue("EFFACER");
  expect(fake.children.list).toHaveLength(1);

  failing = false;
  await erase(page).click();
  await expect(page.getByText(/tout est remis à zéro/)).toBeVisible();
});

test("a parent alone is not told about another one; without children, there is nothing to erase", async ({
  page,
}) => {
  const fake = await signIn(page, { family: { ...EXISTING_FAMILY, parentCount: 1 } });
  await openReset(page);
  await expect(page.getByText("Ton compte et ta famille restent.")).toBeVisible();
  await expect(page.getByText(/L'autre parent/)).toHaveCount(0);

  fake.children.list.length = 0;
  await page.getByRole("link", { name: "Retour aux réglages" }).click();
  await page.getByRole("link", { name: /^Remettre à zéro/ }).click();
  await expect(page.getByText(/aucun enfant dans ta famille/)).toBeVisible();
  await expect(erase(page)).toHaveCount(0);
});

test("a child added on the other phone is named before being erased", async ({ page }) => {
  const fake = await signIn(page);
  fake.children.list.push({ accessories: [], species: "dragon", ...TOM });
  await openReset(page);
  await expect(page.getByText(/\(Léa et Tom\)/)).toBeVisible();
});

test("the other phone loses the children too, without showing them back as eggs", async ({
  page,
}) => {
  const fake = await signInToChild(page, { points: [{ child_id: LEA.id, points: 12 }] });
  await expect.poll(() => fake.realtime.joined()).toBeGreaterThan(0);
  await expect(page.getByTestId("total")).toHaveText("12 pts");
  // Every total the screen shows from now on.
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const total = document.querySelector('[data-testid="total"]')?.textContent;
      if (total) seen.push(total);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });

  const [erased] = fake.points.events.splice(0);
  fake.children.list.length = 0;
  fake.realtime.remove(erased.id);

  await expect(page.getByText("Cet enfant n'est pas dans ta famille.")).toBeVisible({
    timeout: 5000,
  });
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(seen).not.toContain("0 pt");
  await page.getByRole("link", { name: "Retour aux enfants" }).click();
  await expect(page.getByText(/Ajoute ton premier enfant/)).toBeVisible();
});
