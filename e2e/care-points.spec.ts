import { expect, test, type Page } from "@playwright/test";
import {
  ACCESSORIES,
  CARE_POINTS,
  MEAL_FULL_MINUTES,
  POOP_DELAY_MINUTES,
  STAGES,
} from "../src/config/game";
import { listening, signInToChild } from "./support/auth";
import { LEA } from "./support/children";

/** US-43: feeding the creature and cleaning a poop each give the child a point. */

const baby = STAGES[1];
const THRESHOLDS = [...STAGES, ...ACCESSORIES].map(({ threshold }) => threshold);

/** The first total of a hatched creature from which `points` more cross no threshold. */
function quietTotal(points: number): number {
  let total = baby.threshold;
  while (THRESHOLDS.some((t) => t > total && t <= total + points)) total++;
  return total;
}

/** A meal long enough ago for the creature to be hungry again, with its poop out. */
const oldMeal = () => ({
  child_id: LEA.id,
  eaten_at: new Date(
    Date.now() - (Math.max(MEAL_FULL_MINUTES, POOP_DELAY_MINUTES) + 1) * 60_000,
  ).toISOString(),
});

const yesterday = () => new Date(Date.now() - 24 * 60 * 60_000).toISOString();

const total = (page: Page) => page.getByTestId("total");
const carePoints = (page: Page) => page.getByTestId("care-points");

test("feeding and cleaning each give a point, rising over the creature, never undone", async ({
  page,
}) => {
  const before = quietTotal(2 * CARE_POINTS);
  const fake = await signInToChild(page, {
    // Given yesterday: too late to undo, so any « Annuler » would be a care's.
    points: [{ child_id: LEA.id, points: before, given_at: yesterday() }],
    meals: [oldMeal()],
  });
  await listening(fake);
  await expect(total(page)).toHaveText(`${before} pts`);

  await page.getByRole("button", { name: /^Nourrir/ }).click();
  await expect(carePoints(page)).toHaveText(`+${CARE_POINTS}`);
  // The point is VoiceOver's to read in the care's message, not twice.
  await expect(carePoints(page)).toHaveAttribute("aria-hidden", "true");
  await expect(total(page)).toHaveText(`${before + CARE_POINTS} pts`);
  await expect(carePoints(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Nettoyer le caca" }).click();
  await expect(carePoints(page)).toHaveText(`+${CARE_POINTS}`);
  await expect(total(page)).toHaveText(`${before + 2 * CARE_POINTS} pts`);
  expect(fake.meals.fed.map(({ care_points }) => care_points)).toEqual([CARE_POINTS]);
  expect(fake.meals.cleanPoints).toEqual([CARE_POINTS]);

  // The history tells both cares, and neither can be undone: the meal would not come back.
  await page.getByRole("link", { name: "Historique" }).click();
  const rows = page.getByRole("list", { name: "Points de Léa" }).getByRole("listitem");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("A nettoyé un caca");
  await expect(rows.nth(0)).toContainText(`+${CARE_POINTS}`);
  await expect(rows.nth(1)).toContainText("A mangé");
  await expect(page.getByRole("button", { name: /^Annuler/ })).toHaveCount(0);
});

test("the total and its celebration wait until the meal is over", async ({ page }) => {
  const gift = ACCESSORIES.find(({ threshold }) => threshold - CARE_POINTS >= baby.threshold)!;
  const before = gift.threshold - CARE_POINTS;
  const fake = await signInToChild(page, { points: [{ child_id: LEA.id, points: before }] });
  await listening(fake);

  await page.getByRole("button", { name: /^Nourrir/ }).click();
  await expect(carePoints(page)).toBeVisible();
  // While the creature eats, nothing interrupts it.
  const celebration = page.getByRole("dialog", { name: "Nouvel accessoire !" });
  await expect(total(page)).toHaveText(`${before} pts`);
  await expect(celebration).toHaveCount(0);

  await expect(celebration).toBeVisible();
  await celebration.click();
  await expect(total(page)).toHaveText(`${gift.threshold} pts`);
});

test("cleaning a poop during the meal does not cut the meal's wait short", async ({ page }) => {
  const gift = ACCESSORIES.find(({ threshold }) => threshold - 2 * CARE_POINTS >= baby.threshold)!;
  const before = gift.threshold - 2 * CARE_POINTS;
  const fake = await signInToChild(page, {
    points: [{ child_id: LEA.id, points: before, given_at: yesterday() }],
    meals: [oldMeal()],
  });
  await listening(fake);

  await page.getByRole("button", { name: /^Nourrir/ }).click();
  await page.getByRole("button", { name: "Nettoyer le caca" }).click();
  await expect(carePoints(page)).toHaveText(`+${2 * CARE_POINTS}`);
  // Past the poop's spin, the meal is still going: nothing shows yet.
  await page.waitForTimeout(1200);
  const celebration = page.getByRole("dialog", { name: "Nouvel accessoire !" });
  await expect(celebration).toHaveCount(0);
  await expect(total(page)).toHaveText(`${before} pts`);

  await expect(celebration).toBeVisible();
  await celebration.click();
  await expect(total(page)).toHaveText(`${gift.threshold} pts`);
});
