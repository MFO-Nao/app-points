import { expect, test, type Page } from "@playwright/test";
import { CATEGORIES, STAGES } from "../src/config/game";
import { watch } from "./support/animations";
import { signInToChild, type FakeAuth } from "./support/auth";
import { cardName, LEA } from "./support/children";

const OTHER_PARENT = "00000000-0000-4000-8000-000000000002";
const category = CATEGORIES[0];
const total = (page: Page) => page.getByTestId("total");

/** The other parent gives points: the database gets the row and Realtime announces it. */
function otherParentGives(fake: FakeAuth, points = category.points) {
  const row = fake.points.add({
    child_id: LEA.id,
    category_id: category.id,
    points,
    given_by: OTHER_PARENT,
  });
  fake.realtime.insert(row);
}

async function waitForRealtime(fake: FakeAuth) {
  await expect.poll(() => fake.realtime.joined()).toBeGreaterThan(0);
}

test("points given on the other phone show up within 5 seconds, and the creature reacts", async ({
  page,
}) => {
  const fake = await signInToChild(page);
  await waitForRealtime(fake);
  await expect(total(page)).toHaveText("0 pts");
  const started = await watch(page.getByRole("button", { name: /^Créature / }));

  otherParentGives(fake);

  await expect(total(page)).toHaveText(`${category.points} pts`, { timeout: 5000 });
  // An egg wobbles when it reacts.
  await expect.poll(() => started("wobble")).toBe(1);
});

test("a stage crossed on the other phone is celebrated here too", async ({ page }) => {
  const baby = STAGES[1];
  const start = baby.threshold - category.points;
  const fake = await signInToChild(page, {
    points: [{ child_id: LEA.id, category_id: category.id, points: start }],
  });
  await waitForRealtime(fake);
  await expect(total(page)).toHaveText(`${start} pts`);

  otherParentGives(fake);

  const celebration = page.getByRole("dialog", { name: /éclos/ });
  await expect(celebration).toBeVisible({ timeout: 5000 });
  await expect(celebration.getByTestId("celebration-stage")).toHaveText(baby.label);
});

test("points given here are counted once, even when Realtime announces them too", async ({
  page,
}) => {
  const fake = await signInToChild(page);
  await waitForRealtime(fake);
  await page.getByRole("button", { name: "Donner des points" }).click();
  await page
    .getByRole("dialog", { name: "Donner des points" })
    .getByRole("button", { name: new RegExp(`^${category.label}`) })
    .click();
  await expect(total(page)).toHaveText(`${category.points} pts`);

  // The database announces the row this phone just saved.
  fake.realtime.insert({ ...fake.points.events[0], given_by: "self" });
  await page.waitForTimeout(1000);
  await expect(total(page)).toHaveText(`${category.points} pts`);
});

test("coming back to the front catches up on points missed in the background", async ({ page }) => {
  const fake = await signInToChild(page);
  await waitForRealtime(fake);

  // Given while this phone slept: no Realtime message reached it.
  fake.points.add({ child_id: LEA.id, category_id: category.id, points: category.points });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

  await expect(total(page)).toHaveText(`${category.points} pts`, { timeout: 5000 });
});

test("the home page follows the other phone too", async ({ page }) => {
  const fake = await signInToChild(page);
  await waitForRealtime(fake);
  await page.getByRole("link", { name: "Retour aux enfants" }).click();

  otherParentGives(fake);

  await expect(page.getByRole("link", { name: /^Léa/ })).toHaveAccessibleName(
    cardName("Léa", category.points),
    { timeout: 5000 },
  );
});

test("a background read that fails keeps the totals on screen, and the next one catches up", async ({
  page,
}) => {
  const fake = await signInToChild(page, {
    points: [{ child_id: LEA.id, category_id: category.id, points: category.points }],
  });
  await waitForRealtime(fake);
  await expect(total(page)).toHaveText(`${category.points} pts`);
  let failing = true;
  await page.route("**/rest/v1/child_points*", (route) =>
    failing ? route.fulfill({ status: 500, json: { message: "boom" } }) : route.fallback(),
  );

  const failedRead = page.waitForResponse(
    (response) => response.url().includes("child_points") && response.status() === 500,
  );
  otherParentGives(fake);
  await failedRead;
  await expect(total(page)).toHaveText(`${category.points} pts`);
  await expect(page.getByRole("alert").filter({ hasText: "problème" })).toHaveCount(0);

  failing = false;
  otherParentGives(fake);
  await expect(total(page)).toHaveText(`${3 * category.points} pts`, { timeout: 5000 });
});
