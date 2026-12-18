import { expect, test, type Page } from "@playwright/test";
import { PALETTES, SPECIES, STAGES } from "../src/config/game";
import { openChild, signIn } from "./support/auth";
import { cardName, CHILDREN_PER_FAMILY, LEA, type FakeChild } from "./support/children";
import { creatureName } from "./support/creature";
import { give, GIFT } from "./support/points";

const colors = (page: Page) => page.getByRole("radiogroup", { name: "Couleur de l'œuf" });
const eggs = (page: Page) => page.getByRole("radiogroup", { name: "Type d'œuf" });
const preview = (page: Page) => page.getByTestId("egg-preview").getByRole("img");

/**
 * From the next page load, reads of this table fail until something is tapped. Not a moment before:
 * the app also reads again by itself, and « Réessayer » would go away under the finger.
 */
async function failUntilTapped(page: Page, table: "children" | "child_points") {
  await page.addInitScript(() =>
    document.addEventListener("click", () => (document.documentElement.dataset.tapped = ""), {
      capture: true,
    }),
  );
  await page.route(`**/rest/v1/${table}*`, async (route) => {
    const tapped = await page.evaluate(() => "tapped" in document.documentElement.dataset);
    if (tapped) return route.fallback();
    await route.fulfill({ status: 500, json: { message: "boom" } });
  });
}

test("a family without children is invited to add one", async ({ page }) => {
  await signIn(page, { children: [] });
  await page.getByRole("link", { name: "Ajouter un enfant" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nouvel œuf" })).toBeVisible();
});

test("the form offers the 6 colors of the game, with an egg preview", async ({ page }) => {
  await signIn(page, { children: [] });
  await page.getByRole("link", { name: "Ajouter un enfant" }).click();

  await expect(colors(page).getByRole("radio")).toHaveCount(PALETTES.length);
  await expect(colors(page).getByRole("radio", { checked: true })).toHaveAccessibleName(
    PALETTES[0].label,
  );
  for (const palette of PALETTES) {
    const swatch = colors(page).getByRole("radio", { name: palette.label });
    await swatch.click();
    await expect(swatch).toHaveAttribute("aria-checked", "true");
    await expect(preview(page)).toHaveAccessibleName(creatureName(SPECIES[0], palette, STAGES[0]));
  }
  // Large enough for a finger.
  const box = await colors(page).getByRole("radio").first().boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
});

test("the form offers the eggs of the game, drawn in the chosen color, with a preview", async ({
  page,
}) => {
  await signIn(page, { children: [] });
  await page.getByRole("link", { name: "Ajouter un enfant" }).click();
  await expect(eggs(page).getByRole("radio")).toHaveCount(SPECIES.length);

  const color = PALETTES[2];
  await colors(page).getByRole("radio", { name: color.label }).click();
  for (const species of SPECIES) {
    const egg = eggs(page).getByRole("radio", { name: species.eggLabel, exact: true });
    await egg.click();
    await expect(egg).toHaveAttribute("aria-checked", "true");
    // Told by a tick as well as by the outline.
    await expect(page.getByTestId("chosen-egg")).toHaveCount(1);
    await expect(egg.getByTestId("chosen-egg")).toBeVisible();
    await expect(egg.locator("svg")).toHaveAttribute("data-color", color.id);
    await expect(preview(page)).toHaveAccessibleName(creatureName(species, color, STAGES[0]));
    const box = await egg.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});

test("the new child appears on the home page with an egg of their color", async ({ page }) => {
  await signIn(page, { children: [] });
  await page.getByRole("link", { name: "Ajouter un enfant" }).click();
  await page.getByLabel("Prénom").fill("  Zoé ");
  await colors(page).getByRole("radio", { name: "Corail" }).click();
  await page.getByRole("button", { name: "Créer l'œuf" }).click();

  const zoe = page.getByRole("link", { name: /^Zoé/ });
  await expect(zoe).toBeVisible();
  await expect(zoe.getByRole("img", { name: "Créature corail, stade œuf" })).toBeVisible();
  await expect(zoe).toHaveAccessibleName(cardName("Zoé", 0));
});

test("a second egg starts from a fresh form, and can be created too", async ({ page }) => {
  await signIn(page, { children: [] });
  await page.getByRole("link", { name: "Ajouter un enfant" }).click();
  await page.getByLabel("Prénom").fill("Zoé");
  await eggs(page).getByRole("radio").last().click();
  await colors(page).getByRole("radio", { name: "Corail" }).click();
  await page.getByRole("button", { name: "Créer l'œuf" }).click();
  await expect(page.getByRole("link", { name: /^Zoé/ })).toBeVisible();

  // The page kept hidden by the router must not come back busy, with the first child's name.
  await page.getByRole("link", { name: "Ajouter un enfant" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Nouvel œuf" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Créer l'œuf" })).toBeEnabled();
  await expect(page.getByLabel("Prénom")).toHaveValue("");
  await expect(colors(page).getByRole("radio", { name: PALETTES[0].label })).toBeChecked();
  await expect(eggs(page).getByRole("radio").first()).toBeChecked();
  await page.getByLabel("Prénom").fill("Tom");
  await page.getByRole("button", { name: "Créer l'œuf" }).click();
  await expect(page.getByRole("link", { name: /^Tom/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Zoé/ })).toBeVisible();
});

test("a family that already has the most children allowed is told so", async ({ page }) => {
  const children: FakeChild[] = Array.from({ length: CHILDREN_PER_FAMILY }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    first_name: `Enfant ${i + 1}`,
    color: PALETTES[0].id,
  }));
  await signIn(page, { children });
  await page.goto("/enfants/nouveau");
  await page.getByLabel("Prénom").fill("Zoé");
  await page.getByRole("button", { name: "Créer l'œuf" }).click();

  await expect(
    page.getByRole("alert").filter({ hasText: `déjà ${CHILDREN_PER_FAMILY} enfants` }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Nouvel œuf" })).toBeVisible();
});

test("an empty first name is refused", async ({ page }) => {
  await signIn(page, { children: [] });
  await page.getByRole("link", { name: "Ajouter un enfant" }).click();
  await page.getByLabel("Prénom").fill("   ");
  await page.getByRole("button", { name: "Créer l'œuf" }).click();
  // Next.js's route announcer is an alert too: look for this one by its text.
  await expect(page.getByRole("alert").filter({ hasText: "Écris le prénom" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Nouvel œuf" })).toBeVisible();
});

test("each child has their own creature and points", async ({ page }) => {
  await signIn(page, {
    children: [
      { id: "00000000-0000-4000-8000-0000000000c1", first_name: "Léa", color: "mint" },
      { id: "00000000-0000-4000-8000-0000000000c2", first_name: "Tom", color: "sky" },
    ],
  });
  await openChild(page, "Tom");
  await expect(page.getByRole("img", { name: "Créature ciel, stade œuf" })).toBeVisible();
  await give(page);
  await expect(page.getByTestId("total")).toHaveText(`${GIFT.points} pts`);

  await page.getByRole("link", { name: "Retour aux enfants" }).click();
  await expect(page.getByRole("link", { name: /^Tom/ })).toHaveAccessibleName(
    cardName("Tom", GIFT.points),
  );
  await expect(page.getByRole("link", { name: /^Léa/ })).toHaveAccessibleName(cardName("Léa", 0));
});

test("an unknown child address says so", async ({ page }) => {
  await signIn(page);
  await page.goto("/enfants/00000000-0000-4000-8000-0000000000ff");
  await expect(page.getByRole("alert").filter({ hasText: "pas dans ta famille" })).toBeVisible();
});

test("a child page that cannot load the children offers to try again", async ({ page }) => {
  test.setTimeout(30_000);
  await signIn(page);
  await failUntilTapped(page, "children");
  await page.goto(`/enfants/${LEA.id}`);
  await expect(page.getByRole("alert").filter({ hasText: "Un problème est survenu" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("pas dans ta famille")).toHaveCount(0);

  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Léa" })).toBeVisible();
  // A read still on its way asks the page whether it was tapped: let it go quietly.
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a child page that could not load the children recovers by itself", async ({ page }) => {
  test.setTimeout(30_000);
  await signIn(page);
  let failing = true;
  await page.route("**/rest/v1/children*", (route) =>
    failing ? route.fulfill({ status: 400, json: { message: "boom" } }) : route.fallback(),
  );
  await page.goto(`/enfants/${LEA.id}`);
  await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
  failing = false;
  await expect(page.getByRole("heading", { level: 1, name: "Léa" })).toBeVisible({
    timeout: 10_000,
  });
});

test("a save that never answers gives up and lets the parent try again", async ({ page }) => {
  test.setTimeout(45_000);
  await signIn(page, { children: [] });
  await page.getByRole("link", { name: "Ajouter un enfant" }).click();
  // The request stays unanswered, like a stalled connection.
  await page.route("**/rest/v1/children*", (route) =>
    route.request().method() === "POST" ? undefined : route.fallback(),
  );
  await page.getByLabel("Prénom").fill("Zoé");
  await page.getByRole("button", { name: "Créer l'œuf" }).click();
  await expect(page.getByRole("button", { name: "Création…" })).toBeDisabled();
  await expect(page.getByRole("alert").filter({ hasText: "Pas de connexion" })).toBeVisible({
    timeout: 25_000,
  });
  await expect(page.getByRole("button", { name: "Créer l'œuf" })).toBeEnabled();
});

test("the home page offers to try again when the points cannot be read", async ({ page }) => {
  test.setTimeout(30_000);
  await signIn(page, { points: [{ child_id: LEA.id, category_id: "heart", points: 30 }] });
  await failUntilTapped(page, "child_points");
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: "Un problème est survenu" })).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("link", { name: /^Léa/ })).toHaveAccessibleName(cardName("Léa", 30));
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
