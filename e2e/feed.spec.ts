import { expect, test, type Page } from "@playwright/test";
import { CARE_POINTS, MEAL_FULL_MINUTES, SPECIES, STAGES } from "../src/config/game";
import { pointsText } from "../src/components/ui/pointsText";
import { SOUNDS } from "../src/features/sound/sounds";
import { watch } from "./support/animations";
import { fakeAudio } from "./support/audio";
import { listening, signInToChild, type FakeData } from "./support/auth";
import { LEA } from "./support/children";
import type { FakeMeal } from "./support/meals";

const baby = STAGES[1];
const FULL_MS = MEAL_FULL_MINUTES * 60_000;

const hatched = (data: FakeData = {}): FakeData => ({
  points: [{ child_id: LEA.id, points: baby.threshold }],
  ...data,
});

const feedButton = (page: Page) => page.getByRole("button", { name: /^Nourrir/ });
const creature = (page: Page) => page.getByRole("button", { name: /^Créature / });

/** « Nourrir » is greyed and says why: the creature is full. */
async function expectFull(page: Page) {
  await expect(feedButton(page)).toHaveAccessibleName("Nourrir, indisponible : ventre plein");
  await expect(feedButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("J'ai le ventre plein !")).toBeVisible();
}

async function expectHungry(page: Page) {
  await expect(feedButton(page)).toHaveAccessibleName("Nourrir");
  await expect(feedButton(page)).toHaveAttribute("aria-disabled", "false");
  await expect(page.getByText("J'ai le ventre plein !")).toHaveCount(0);
}

/** Signs in to Léa, hatched, with the page's clock in the test's hands. */
async function openWithClock(page: Page, meals: FakeMeal[] = []) {
  await page.clock.install({ time: new Date() });
  return signInToChild(page, hatched({ meals }));
}

for (const { id: species, food } of SPECIES) {
  test(`the ${species} eats its own food at the mouth, then is full and says so`, async ({
    page,
  }) => {
    const audio = await fakeAudio(page);
    const fake = await signInToChild(page, hatched({ children: [{ ...LEA, species }] }));
    await listening(fake);
    await expectHungry(page);
    const started = await watch(creature(page));

    await feedButton(page).click();

    const meal = creature(page).locator('[data-part="meal"]');
    await expect(meal.locator(`[data-food="${food}"]`)).toBeAttached();
    await expect(creature(page).locator('[data-part="bubble"]')).toContainText("Miam !");
    await expect(page.getByRole("status")).toHaveText(
      `Miam ! ${LEA.first_name} a bien mangé. +${pointsText(CARE_POINTS)}.`,
    );
    await expect.poll(() => started("munch")).toBe(1);
    await expect.poll(audio.played).toEqual(SOUNDS.crunch.map((note) => note.frequency));
    expect(fake.meals.fed).toEqual([
      { child: LEA.id, full_minutes: MEAL_FULL_MINUTES, care_points: CARE_POINTS },
    ]);
    await expectFull(page);
    // The meal is over once the bubble has gone.
    await expect(meal).toHaveCount(0, { timeout: 5000 });
    await expect(creature(page).locator('[data-part="bubble"]')).toHaveCount(0);

    // Full: another touch feeds nothing (Playwright waits for a button not aria-disabled: force).
    await feedButton(page).click({ force: true });
    await expect(creature(page).locator('[data-part="meal"]')).toHaveCount(0);
    expect(fake.meals.fed).toHaveLength(1);
  });
}

test("a full creature is hungry again once the full time is over", async ({ page }) => {
  const fake = await openWithClock(page);
  await feedButton(page).click();
  await expectFull(page);

  fake.meals.shift(FULL_MS - 60_000);
  await page.clock.fastForward(FULL_MS - 60_000);
  await expectFull(page);

  fake.meals.shift(60_000 + 1000);
  await page.clock.fastForward(60_000 + 1000);
  await expectHungry(page);
  await feedButton(page).click();
  await expectFull(page);
  expect(fake.meals.fed).toHaveLength(2);
});

test("a meal given on the other phone makes the creature full here too, until the time is over", async ({
  page,
}) => {
  const fake = await openWithClock(page);
  await listening(fake);
  await expectHungry(page);

  fake.realtime.insert(fake.meals.add({ child_id: LEA.id }), "meals");

  await expectFull(page);
  // Only the phone where the child fed it plays the meal.
  await expect(creature(page).locator('[data-part="meal"]')).toHaveCount(0);

  fake.meals.shift(FULL_MS + 1000);
  await page.clock.fastForward(FULL_MS + 1000);
  await expectHungry(page);
});

test("fed first on the other phone, the meal here is refused quietly and shows full", async ({
  page,
}) => {
  const fake = await signInToChild(page, hatched());
  await listening(fake);
  // Not announced yet: this phone still shows it hungry.
  fake.meals.add({ child_id: LEA.id });

  await feedButton(page).click();

  await expectFull(page);
  await expect(creature(page).locator('[data-part="meal"]')).toHaveCount(0);
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
});

test("a creature that ate an hour ago is still full when the app opens", async ({ page }) => {
  await openWithClock(page, [
    { child_id: LEA.id, eaten_at: new Date(Date.now() - 60 * 60_000).toISOString() },
  ]);
  await expectFull(page);
});

test("an egg has no care: no « Nourrir »", async ({ page }) => {
  await signInToChild(page);
  await expect(page.getByRole("button", { name: "Donner des points" })).toBeVisible();
  await expect(feedButton(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Soins" })).toHaveCount(0);
});

test("with reduced motion, the food only fades and the creature stays still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInToChild(page, hatched());
  const started = await watch(creature(page));
  await feedButton(page).click();
  await expect(creature(page).locator('[data-part="bubble"]')).toBeAttached();
  await expect(creature(page).locator('[data-part="meal"]')).toHaveCount(0, { timeout: 5000 });
  expect(await started("munch")).toBe(0);
  expect(await started("fade-out")).toBe(1);
  await expectFull(page);
});

test("a meal that could not be saved says so, and the creature can be fed again", async ({
  page,
}) => {
  await signInToChild(page, hatched());
  await page.route("**/rest/v1/rpc/feed*", (route) => route.abort(), { times: 1 });
  await feedButton(page).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    "Pas de connexion : ta créature n'a pas mangé. Réessaie.",
  );
  await expectHungry(page);
  await feedButton(page).click();
  await expectFull(page);
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
});
