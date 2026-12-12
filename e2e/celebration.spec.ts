import { expect, test, type Page } from "@playwright/test";
import { CATEGORIES, SPECIES, STAGES } from "../src/config/game";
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

/** Points the child already has in the database when the app loads. */
function startingWith(points: number) {
  return {
    points: Array.from({ length: points / category.points }, () => ({
      child_id: LEA.id,
      category_id: category.id,
      points: category.points,
    })),
  };
}

const celebration = (page: Page) => page.getByRole("dialog", { name: /éclos|grandi/ });

/** The demo page, with the buttons that replay the celebrations of a species. */
async function openDemo(page: Page) {
  await page.goto("/demo/creature");
  await page.getByRole("radio", { name: SPECIES[0].label }).click();
}

test("hatching: the egg cracks and splits open, then a tap closes the celebration", async ({
  page,
}) => {
  await signInToChild(page, startingWith(baby.threshold - category.points));
  await expect(page.getByRole("img", { name: /stade œuf/ })).toBeVisible();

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
  await expect(page.getByRole("img", { name: /stade bébé,/ })).toBeVisible();
});

test("a later stage gets its own announcement", async ({ page }) => {
  await signInToChild(page, startingWith(small.threshold - category.points));

  await give(page);

  const dialog = celebration(page);
  await expect(dialog.getByRole("heading", { name: "Ta créature a grandi !" })).toBeVisible();
  await expect(dialog.getByTestId("celebration-stage")).toHaveText(small.label);
  await expect(dialog.getByRole("img", { name: /stade petit,/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("no celebration when no threshold is crossed", async ({ page }) => {
  await signInToChild(page);
  await give(page);
  await expect(page.getByTestId("total")).toHaveText(`${category.points} pts`);
  await expect(
    page.getByRole("img", { name: new RegExp(`stade ${egg.label.toLowerCase()},`) }),
  ).toBeVisible();
  await expect(celebration(page)).toHaveCount(0);
});

test("celebration animations only move transform and opacity", async ({ page }) => {
  await openDemo(page);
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
  await openDemo(page);
  await page.getByRole("button", { name: "Voir une évolution" }).click();
  await expect(celebration(page).getByTestId("celebration-stage")).toHaveText(small.label);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("nothing moves: no confetti, the new stage only fades in", async ({ page }) => {
    await openDemo(page);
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
