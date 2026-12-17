import { expect, test, type Page } from "@playwright/test";
import { CARE_POINTS, MAX_VISIBLE_POOPS, POOP_DELAY_MINUTES, STAGES } from "../src/config/game";
import { pointsText } from "../src/components/ui/pointsText";
import { SOUNDS } from "../src/features/sound/sounds";
import { watch } from "./support/animations";
import { fakeAudio } from "./support/audio";
import { listening, signIn, signInToChild, type FakeData } from "./support/auth";
import { LEA } from "./support/children";
import type { FakeMeal } from "./support/meals";

const baby = STAGES[1];
const DELAY_MS = POOP_DELAY_MINUTES * 60_000;

const hatched = (meals: FakeMeal[] = []): FakeData => ({
  points: [{ child_id: LEA.id, points: baby.threshold }],
  meals,
});

/** A meal of Léa eaten `minutes` ago. */
const eaten = (minutes: number, extra: Partial<FakeMeal> = {}): FakeMeal => ({
  child_id: LEA.id,
  eaten_at: new Date(Date.now() - minutes * 60_000).toISOString(),
  ...extra,
});

const poops = (page: Page) => page.getByRole("button", { name: "Nettoyer le caca" });
const creature = (page: Page) => page.getByRole("button", { name: /^Créature / });

test("a poop comes some time after a meal; touching it cleans it and the creature is happy", async ({
  page,
}) => {
  const audio = await fakeAudio(page);
  await page.clock.install({ time: new Date() });
  const fake = await signInToChild(page, hatched());
  await page.getByRole("button", { name: /^Nourrir/ }).click();
  await expect(page.getByRole("button", { name: /^Nourrir/ })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(poops(page)).toHaveCount(0);

  fake.meals.shift(DELAY_MS - 60_000);
  await page.clock.fastForward(DELAY_MS - 60_000);
  await expect(poops(page)).toHaveCount(0);
  fake.meals.shift(60_000 + 1000);
  await page.clock.fastForward(60_000 + 1000);
  await expect(poops(page)).toHaveCount(1);
  // No reproach anywhere, and the creature still smiles.
  expect((await page.locator("main:visible").innerText()).toLowerCase()).not.toMatch(
    /sale|triste|malade/,
  );

  const before = (await audio.played()).length;
  const started = await watch(creature(page));
  await poops(page).click();
  await expect(page.getByRole("status")).toHaveText(
    `Tout propre ! ${LEA.first_name} est content. +${pointsText(CARE_POINTS)}.`,
  );
  await expect.poll(() => started("jump")).toBe(1);
  await expect
    .poll(async () => (await audio.played()).slice(before))
    .toEqual(SOUNDS.bubbles.map((note) => note.frequency));
  expect(fake.meals.cleaned).toEqual([fake.meals.list[0].id]);
  await expect(page.locator('[data-part="poop"]')).toHaveCount(0, { timeout: 5000 });
  // The meal and the cleaning each gave their point (US-43).
  expect(fake.meals.cleanPoints).toEqual([CARE_POINTS]);
  await expect(page.getByTestId("total")).toHaveText(`${baby.threshold + 2 * CARE_POINTS} pts`);
});

test("at most the maximum of poops show, left then right, and cleaning them is enough", async ({
  page,
}) => {
  const meals = Array.from({ length: MAX_VISIBLE_POOPS + 1 }, (_, i) =>
    eaten(POOP_DELAY_MINUTES + 60 - i),
  );
  const fake = await signInToChild(page, hatched(meals));
  await expect(poops(page)).toHaveCount(MAX_VISIBLE_POOPS);
  // None hides the creature: each stands by a side of it.
  const frame = (await creature(page).boundingBox())!;
  for (const poop of await poops(page).all()) {
    const box = (await poop.boundingBox())!;
    const middle = box.x + box.width / 2;
    expect(Math.abs(middle - (frame.x + frame.width / 2))).toBeGreaterThan(frame.width / 4);
  }

  // Cleaning the poops shown is enough: the older one waiting never comes in.
  for (let left = MAX_VISIBLE_POOPS; left > 0; left--) {
    await poops(page).first().click();
    await expect(poops(page)).toHaveCount(left - 1);
  }
  expect(fake.meals.cleaned).toHaveLength(MAX_VISIBLE_POOPS);
  // The oldest meal (eaten first) is the one left out.
  expect(fake.meals.cleaned).not.toContain(fake.meals.list[0].id);
});

test("a poop cleaned on the other phone goes away here, and cannot be cleaned twice", async ({
  page,
}) => {
  const fake = await signInToChild(page, hatched([eaten(POOP_DELAY_MINUTES + 5)]));
  await listening(fake);
  await expect(poops(page)).toHaveCount(1);

  const [meal] = fake.meals.list;
  meal.cleaned_at = new Date().toISOString();
  fake.realtime.update(meal, "meals");

  await expect(poops(page)).toHaveCount(0);
  await expect(page.locator('[data-part="spark"]')).toHaveCount(0);
});

test("a poop cleaned first on the other phone, not yet announced, goes away quietly", async ({
  page,
}) => {
  const fake = await signInToChild(page, hatched([eaten(POOP_DELAY_MINUTES + 5)]));
  await listening(fake);
  fake.meals.list[0].cleaned_at = new Date().toISOString();

  await poops(page).click();

  await expect(page.locator('[data-part="poop"]')).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  expect(fake.meals.cleaned).toHaveLength(1);
});

test("a poop that could not be cleaned comes back, with a message", async ({ page }) => {
  const fake = await signInToChild(page, hatched([eaten(POOP_DELAY_MINUTES + 5)]));
  await page.route("**/rest/v1/rpc/clean_poop*", (route) => route.abort(), { times: 1 });
  await poops(page).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    "Pas de connexion : le caca n'est pas nettoyé. Réessaie.",
  );
  await expect(poops(page)).toHaveCount(1);
  await poops(page).click();
  await expect(poops(page)).toHaveCount(0, { timeout: 5000 });
  // The first request never reached the database.
  expect(fake.meals.cleaned).toHaveLength(1);
});

test("the home card shows a little poop while one waits, and only then", async ({ page }) => {
  const fake = await signIn(page, hatched([eaten(POOP_DELAY_MINUTES + 5)]));
  const card = page.getByRole("link", { name: new RegExp(`^${LEA.first_name},`) });
  await expect(card).toHaveAccessibleName(/Un caca à nettoyer$/);
  await expect(card.getByTestId("poop-waiting")).toBeVisible();

  await card.click();
  await poops(page).click();
  await expect.poll(() => fake.meals.cleaned).toHaveLength(1);
  await page.getByRole("link", { name: "Retour aux enfants" }).click();
  await expect(card.getByTestId("poop-waiting")).toHaveCount(0);
  await expect(card).not.toHaveAccessibleName(/caca/);
});

test("an egg never has a poop", async ({ page }) => {
  await signInToChild(page, { meals: [eaten(POOP_DELAY_MINUTES + 5)] });
  await expect(page.getByRole("button", { name: "Donner des points" })).toBeVisible();
  await expect(poops(page)).toHaveCount(0);
});

test("with reduced motion, a cleaned poop only fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInToChild(page, hatched([eaten(POOP_DELAY_MINUTES + 5)]));
  const started = await watch(page.locator("main:visible"));
  await poops(page).click();
  await expect(page.locator('[data-part="poop"]')).toHaveCount(0, { timeout: 5000 });
  expect(await started("fade-out")).toBeGreaterThan(0);
  expect(await started("spin")).toBe(0);
});
