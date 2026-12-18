import { expect, test, type Page } from "@playwright/test";
import { STAGES } from "../src/config/game";
import { listening, signInToChild } from "./support/auth";
import { LEA } from "./support/children";

/**
 * The creature is drawn once, whatever it went through: a meal, a jump, a night. Two drawings,
 * one still behind the other, came from elements sharing a key (the meal and the reaction).
 */

const creature = (page: Page) => page.getByRole("button", { name: /Créature / });
const drawings = (page: Page) => creature(page).locator('[data-part="breathing"]');

test("after a meal, a jump, a night and a wake-up, the creature is drawn once", async ({
  page,
}) => {
  const fake = await signInToChild(page, {
    points: [{ child_id: LEA.id, points: STAGES[1].threshold }],
  });
  await listening(fake);
  await expect(drawings(page)).toHaveCount(1);

  await page.getByRole("button", { name: /^Nourrir/ }).click();
  // The meal is over once its bubble has gone.
  await expect(creature(page).locator('[data-part="bubble"]')).toBeAttached();
  await expect(creature(page).locator('[data-part="bubble"]')).toHaveCount(0, { timeout: 8000 });
  await expect(drawings(page)).toHaveCount(1);

  await creature(page).click();
  await expect(drawings(page)).toHaveCount(1);

  await page.getByRole("button", { name: /^Dormir/ }).click();
  await expect(creature(page)).toHaveAccessibleName(/ dort. /);
  await expect(drawings(page)).toHaveCount(1);
  await page.getByRole("button", { name: /^Réveiller/ }).click();
  await expect(creature(page)).not.toHaveAccessibleName(/ dort. /);
  await creature(page).click();
  await expect(drawings(page)).toHaveCount(1);
});
