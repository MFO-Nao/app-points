import { expect, test, type Page } from "@playwright/test";
import { pointsText } from "../src/domain/pointsText";
import { ACCESSORIES, STAGES } from "../src/config/game";
import { giftGauge } from "../src/domain/giftGauge";
import { progressFor } from "../src/domain/progress";
import { signIn, signInToChild } from "./support/auth";
import { LEA } from "./support/children";
import { give, GIFT } from "./support/points";

const [egg, baby] = STAGES;
const adult = STAGES[STAGES.length - 1];
const last = Math.max(...ACCESSORIES.map(({ threshold }) => threshold));

const gifts = (page: Page) => page.locator("main:visible").getByTestId("gift");
const remaining = (page: Page) =>
  page
    .locator("main:visible")
    .locator('[data-testid="remaining"], [data-testid="remaining-after"]');
const states = (page: Page) =>
  gifts(page).evaluateAll((all) => all.map((gift) => gift.getAttribute("data-state")));
const startingWith = (points: number) => ({ points: [{ child_id: LEA.id, points }] });

/** What the gauge says for a total, nearest first, as the screen writes it. */
function lines(total: number) {
  const { next, pointsToNext } = progressFor(total, STAGES);
  const { pointsToGift } = giftGauge(total, STAGES, ACCESSORIES);
  const gift = pointsToGift === null ? null : `Encore ${pointsText(pointsToGift)} avant un cadeau`;
  const stage = next
    ? `Encore ${pointsText(pointsToNext)} avant ${next.label}`
    : gift
      ? null
      : "Tous les cadeaux sont gagnés !";
  return [gift, stage].filter((line) => line !== null);
}

/** The same lines, as the screen shows them (US-49): the nearest next to the stage, the other below. */
const onScreen = lines;

const expectedStates = (total: number) =>
  giftGauge(total, STAGES, ACCESSORIES).gifts.map(({ state }) => state);

test("the gifts of the stage wait on the gauge, and the next one opens once reached", async ({
  page,
}) => {
  const [first] = giftGauge(baby.threshold, STAGES, ACCESSORIES).gifts;
  const before = Math.max(baby.threshold, first.threshold - GIFT.points);
  const after = before + GIFT.points;
  await signInToChild(page, startingWith(before));

  await expect(gifts(page)).toHaveCount(expectedStates(before).length);
  expect(await states(page)).toEqual(expectedStates(before));
  expect(await states(page)).toContain("next");
  await expect(remaining(page)).toHaveText(onScreen(before));
  // VoiceOver reads where the gauge leads, then both lines, the second one in lower case.
  const [nearest, ...others] = lines(before);
  const gauge = page.getByRole("progressbar", {
    name: `Progression vers ${progressFor(before, STAGES).next!.label}`,
  });
  await expect(gauge).toHaveAttribute(
    "aria-valuetext",
    [nearest, ...others.map((line) => line.charAt(0).toLowerCase() + line.slice(1))].join(", "),
  );
  // A parcel never tells which accessory it holds.
  await expect(page.locator("main:visible").getByRole("progressbar")).not.toContainText(
    ACCESSORIES[0].label,
  );

  await give(page);
  // The gift reached is celebrated first, then closed with a tap.
  const celebration = page.getByRole("dialog", { name: "Nouvel accessoire !" });
  await expect(celebration).toBeVisible();
  await celebration.click();
  await expect(celebration).toBeHidden();
  await expect(page.getByTestId("total")).toHaveText(`${after} pts`);
  await expect.poll(() => states(page)).toEqual(expectedStates(after));
  await expect(remaining(page)).toHaveText(onScreen(after));
});

test("an egg has no gift: its gauge leads to hatching", async ({ page }) => {
  await signInToChild(page, startingWith(egg.threshold));
  await expect(remaining(page)).toHaveText(onScreen(egg.threshold));
  await expect(gifts(page)).toHaveCount(0);
});

test("a grown creature's gauge leads to its last gift, instead of staying full", async ({
  page,
}) => {
  await signInToChild(page, startingWith(adult.threshold));
  await expect(remaining(page)).toHaveText(onScreen(adult.threshold));
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    String(Math.round(giftGauge(adult.threshold, STAGES, ACCESSORIES).ratio * 100)),
  );
  await expect(gifts(page)).toHaveCount(expectedStates(adult.threshold).length);
});

test("once every gift is earned, the gauge is full and says so", async ({ page }) => {
  await signInToChild(page, startingWith(Math.max(last, adult.threshold)));
  await expect(remaining(page)).toHaveText("Tous les cadeaux sont gagnés !");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  expect(await states(page)).not.toContain("next");
});

test("the home card shows the same gifts, smaller", async ({ page }) => {
  const total = baby.threshold;
  await signIn(page, startingWith(total));
  const card = page.getByRole("link", { name: /^Léa,/ });
  await expect(card.getByTestId("gift")).toHaveCount(expectedStates(total).length);
  const box = (await card.getByTestId("gift").first().boundingBox())!;
  expect(box.width).toBeLessThan(30);
});

test("with reduced motion, the next gift stays still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInToChild(page, startingWith(baby.threshold));
  const next = page.locator('main:visible [data-testid="gift"][data-state="next"]');
  await expect(next).toHaveCount(1);
  expect(await next.evaluate((gift) => getComputedStyle(gift).animationName)).toBe("none");
});
