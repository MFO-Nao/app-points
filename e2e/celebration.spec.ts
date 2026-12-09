import { expect, test, type Page } from "@playwright/test";
import { CATEGORIES, STAGES } from "../src/config/game";
import { signInToChild } from "./support/auth";
import { LEA } from "./support/children";

const [egg, baby, small] = STAGES;
const category = CATEGORIES[0];

async function give(page: Page) {
  await page.getByRole("button", { name: "Donner des points" }).click();
  await page
    .getByRole("dialog", { name: "Donner des points" })
    .getByRole("button", { name: new RegExp(`^${category.label}`) })
    .click();
}

/** Stores points in the local journal before the app loads. */
async function startWith(page: Page, points: number) {
  const events = Array.from({ length: points / category.points }, () => ({
    childId: LEA.id,
    categoryId: category.id,
    points: category.points,
    givenAt: "2026-12-08T10:00:00.000Z",
  }));
  await page.addInitScript((journal) => {
    localStorage.setItem("eclo.pointEvents.v2", journal);
  }, JSON.stringify(events));
}

const celebration = (page: Page) => page.getByRole("dialog", { name: /éclos|grandi/ });

test("hatching: the egg cracks and splits open, then a tap closes the celebration", async ({
  page,
}) => {
  await startWith(page, baby.threshold - category.points);
  await signInToChild(page);
  await expect(page.getByRole("img", { name: /stade œuf$/ })).toBeVisible();

  await give(page);

  const dialog = celebration(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Ton œuf a éclos !" })).toBeVisible();
  await expect(dialog.getByTestId("celebration-stage")).toHaveText(baby.label);
  for (const part of ["shaking-egg", "crack", "egg-top", "egg-bottom", "hatched-baby"]) {
    const animated = await dialog
      .locator(`[data-part="${part}"]`)
      .evaluate((element) => element.getAnimations().length);
    expect(animated, `${part} is animated`).toBeGreaterThan(0);
  }

  await dialog.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("img", { name: /stade bébé$/ })).toBeVisible();
});

test("a later stage gets its own announcement", async ({ page }) => {
  await startWith(page, small.threshold - category.points);
  await signInToChild(page);

  await give(page);

  const dialog = celebration(page);
  await expect(dialog.getByRole("heading", { name: "Ta créature a grandi !" })).toBeVisible();
  await expect(dialog.getByTestId("celebration-stage")).toHaveText(small.label);
  await expect(dialog.getByRole("img", { name: /stade petit$/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("no celebration when no threshold is crossed", async ({ page }) => {
  await signInToChild(page);
  await give(page);
  await expect(page.getByTestId("total")).toHaveText(`${category.points} pts`);
  await expect(
    page.getByRole("img", { name: new RegExp(`stade ${egg.label.toLowerCase()}$`) }),
  ).toBeVisible();
  await expect(celebration(page)).toHaveCount(0);
});

test("celebration animations only move transform and opacity", async ({ page }) => {
  await page.goto("/demo/creature");
  await page.getByRole("button", { name: "Voir l'éclosion" }).click();
  await expect(celebration(page)).toBeVisible();

  const properties = await page.evaluate(() => {
    const animated = new Set<string>();
    for (const animation of document.getAnimations()) {
      for (const keyframe of (animation.effect as KeyframeEffect).getKeyframes()) {
        for (const key of Object.keys(keyframe)) {
          if (!["offset", "easing", "composite", "computedOffset"].includes(key)) animated.add(key);
        }
      }
    }
    return [...animated];
  });
  expect(properties.length).toBeGreaterThan(0);
  for (const property of properties) expect(["transform", "opacity"]).toContain(property);
});

test("the demo page replays an evolution", async ({ page }) => {
  await page.goto("/demo/creature");
  await page.getByRole("button", { name: "Voir une évolution" }).click();
  await expect(celebration(page).getByTestId("celebration-stage")).toHaveText(small.label);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing moves: no confetti, the new stage only fades in", async ({ page }) => {
    await page.goto("/demo/creature");
    await page.getByRole("button", { name: "Voir l'éclosion" }).click();
    const dialog = celebration(page);
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-part="confetti"]').first()).toBeHidden();

    const moving = await page.evaluate(() =>
      document
        .getAnimations()
        .flatMap((animation) => (animation.effect as KeyframeEffect).getKeyframes())
        .some((keyframe) => "transform" in keyframe),
    );
    expect(moving).toBe(false);
  });
});
