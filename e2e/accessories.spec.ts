import { expect, test, type Page } from "@playwright/test";
import { ACCESSORIES, MAX_POINTS_PER_GIFT, STAGES } from "../src/config/game";
import { signInToChild } from "./support/auth";
import { LEA } from "./support/children";
import { accessoriesCrossed } from "../src/domain/accessories";
import { stagesToCelebrate } from "../src/domain/progress";
import { give, GIFT } from "./support/points";

const [bow] = ACCESSORIES;
const last = ACCESSORIES[ACCESSORIES.length - 1];
const OTHER_PARENT = "00000000-0000-4000-8000-000000000002";

/** Points the child already has in the database when the app loads, as one line. */
function startingWith(points: number) {
  return { points: [{ child_id: LEA.id, points }] };
}

const accessoryCelebration = (page: Page) =>
  page.getByRole("dialog", { name: "Nouvel accessoire !" });
/** The unlocked accessories: the wardrobe tiles that can be tapped. */
const unlocked = (page: Page) =>
  page.getByRole("list", { name: "Accessoires de Léa" }).getByRole("button");

test("reaching a threshold unlocks the accessory with a celebration", async ({ page }) => {
  await signInToChild(page, startingWith(bow.threshold - GIFT.points));
  await expect(unlocked(page)).toHaveCount(0);

  await give(page);

  const dialog = accessoryCelebration(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId("celebration-accessory")).toHaveText(bow.label);
  await expect(dialog.locator(`[data-accessory="${bow.id}"]`)).toBeVisible();

  await dialog.click();
  await expect(dialog).toBeHidden();
  await expect(unlocked(page)).toHaveText([bow.label]);
});

test("the accessories already unlocked are listed, without a celebration", async ({ page }) => {
  const total = ACCESSORIES[ACCESSORIES.length - 2].threshold;
  await signInToChild(page, startingWith(total));
  await expect(unlocked(page)).toHaveText(
    ACCESSORIES.filter((accessory) => accessory.threshold <= total).map(({ label }) => label),
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("points from the other phone crossing several thresholds: the stage, then each accessory", async ({
  page,
}) => {
  // From the first accessory to the last one, in one go: whatever the thresholds in game.ts.
  const before = bow.threshold;
  const after = last.threshold;
  const stages = stagesToCelebrate(before, after, STAGES);
  const accessories = accessoriesCrossed(before, after, ACCESSORIES);
  expect(stages, "game.ts puts a stage between the first and the last accessory").not.toEqual([]);
  const fake = await signInToChild(page, startingWith(before));
  await expect.poll(() => fake.realtime.joined()).toBeGreaterThan(0);

  fake.realtime.insert(
    fake.points.add({
      child_id: LEA.id,
      points: after - before,
      given_by: OTHER_PARENT,
    }),
  );

  const evolution = page.getByRole("dialog", { name: "Ta créature a grandi !" });
  await expect(evolution.getByTestId("celebration-stage")).toHaveText(stages.at(-1)!.label, {
    timeout: 5000,
  });
  await evolution.click();

  for (const accessory of accessories) {
    const dialog = accessoryCelebration(page);
    await expect(dialog.getByTestId("celebration-accessory")).toHaveText(accessory.label);
    await dialog.click();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(unlocked(page)).toHaveText(ACCESSORIES.map(({ label }) => label));
});

test("one gift can hatch the egg and unlock accessories: each is celebrated in turn", async ({
  page,
}) => {
  const before = STAGES[1].threshold - 1;
  const gift = { ...GIFT, points: MAX_POINTS_PER_GIFT };
  const after = before + gift.points;
  const stages = stagesToCelebrate(before, after, STAGES);
  const accessories = accessoriesCrossed(before, after, ACCESSORIES);
  expect(accessories, "game.ts lets one gift hatch the egg and reach an accessory").not.toEqual([]);
  await signInToChild(page, startingWith(before));

  await give(page, gift);

  await expect(page.getByTestId("total")).toHaveText(`${after} pts`);
  for (const stage of stages) {
    const dialog = page.getByRole("dialog", { name: /éclos|grandi/ });
    await expect(dialog.getByTestId("celebration-stage")).toHaveText(stage.label);
    await dialog.click();
  }
  for (const accessory of accessories) {
    const dialog = accessoryCelebration(page);
    await expect(dialog.getByTestId("celebration-accessory")).toHaveText(accessory.label);
    await dialog.click();
  }
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("no accessory celebration when no threshold is crossed", async ({ page }) => {
  await signInToChild(page, startingWith(bow.threshold));
  await give(page);
  await expect(page.getByTestId("total")).toHaveText(`${bow.threshold + GIFT.points} pts`);
  await expect(accessoryCelebration(page)).toHaveCount(0);
});

test("the same accessory crossed again while celebrated is celebrated again", async ({ page }) => {
  const fake = await signInToChild(page, startingWith(bow.threshold - GIFT.points));
  await expect.poll(() => fake.realtime.joined()).toBeGreaterThan(0);
  await give(page);
  const dialog = accessoryCelebration(page);
  await expect(dialog.getByTestId("celebration-accessory")).toHaveText(bow.label);

  // Meanwhile, the point is undone, then points cross the threshold again.
  const undone = fake.points.events.pop();
  fake.realtime.remove(undone?.id ?? "");
  await expect(page.getByTestId("total")).toHaveText(`${bow.threshold - GIFT.points} pts`);
  fake.realtime.insert(fake.points.add({ child_id: LEA.id, points: GIFT.points }));
  await expect(page.getByTestId("total")).toHaveText(`${bow.threshold} pts`);

  await dialog.click();
  await expect(dialog.getByTestId("celebration-accessory")).toHaveText(bow.label);
  await dialog.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
