import { expect, test, type Locator, type Page } from "@playwright/test";
import { SPECIES } from "../src/config/game";
import { touch } from "./support/animations";

/** Any species will do: each one's own movements are tested in species-demo.spec.ts. */
const [species] = SPECIES;
const told = `, ${species.label.toLowerCase()}`;
const eggTold = `, ${species.eggLabel.toLowerCase()}`;

/** Names of the CSS animations currently running on the element or its descendants. */
async function animationNames(locator: Locator) {
  return locator.evaluate((element) =>
    element
      .getAnimations({ subtree: true })
      .map((animation) => (animation as CSSAnimation).animationName),
  );
}

function creature(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

/** CSS module class names are hashed: match the original keyframes name inside them. */
function hasAnimation(names: string[], keyframes: string) {
  return names.some((name) => name.includes(keyframes));
}

test.beforeEach(async ({ page }) => {
  await page.goto("/demo/creature");
  await page.getByRole("radio", { name: species.label }).click();
});

test("creatures breathe and blink at rest, forever", async ({ page }) => {
  const baby = creature(page, `Créature menthe, stade bébé${told}`);
  const loops = await baby.evaluate((element) =>
    element.getAnimations({ subtree: true }).map((animation) => ({
      name: (animation as CSSAnimation).animationName,
      iterations: animation.effect?.getTiming().iterations,
      target: (animation.effect as KeyframeEffect).target?.getAttribute("data-part"),
    })),
  );
  expect(loops).toContainEqual(
    expect.objectContaining({ target: "breathing", iterations: Infinity }),
  );
  expect(loops).toContainEqual(expect.objectContaining({ target: "pupils", iterations: Infinity }));

  const egg = creature(page, `Créature menthe, stade œuf${eggTold}`);
  expect(hasAnimation(await animationNames(egg), "breathe")).toBe(true);
});

test("touching a hatched creature makes it jump with hearts", async ({ page }) => {
  const adult = creature(page, `Créature corail, stade adulte${told}`);
  const started = await touch(adult);

  await expect.poll(() => started("jump")).toBe(1);
  await expect.poll(() => started("heart-rise")).toBe(3);

  // Hearts fade out and are removed, and the creature goes back to rest.
  await expect(adult.locator('[data-part="heart"]')).toHaveCount(0, { timeout: 3000 });
  await expect(adult.locator("[data-reaction]")).toHaveCount(0);
});

test("touching an egg makes it wobble, without hearts", async ({ page }) => {
  const egg = creature(page, `Créature ciel, stade œuf${eggTold}`);
  const started = await touch(egg);

  await expect.poll(() => started("wobble")).toBe(1);
  expect(await started("heart-rise")).toBe(0);
});

test("animations only move transform and opacity", async ({ page }) => {
  await creature(page, `Créature rose, stade grand${told}`).click();
  await creature(page, `Créature soleil, stade œuf${eggTold}`).click();

  const properties = await page.evaluate(() => {
    const animated = new Set<string>();
    for (const animation of document.getAnimations()) {
      for (const keyframe of (animation.effect as KeyframeEffect).getKeyframes()) {
        for (const key of Object.keys(keyframe)) {
          if (!["offset", "easing", "composite", "computedOffset"].includes(key)) {
            animated.add(key);
          }
        }
      }
    }
    return [...animated];
  });

  expect(properties.length).toBeGreaterThan(0);
  for (const property of properties) expect(["transform", "opacity"]).toContain(property);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("creatures stay still and hearts only fade", async ({ page }) => {
    const baby = creature(page, `Créature lavande, stade bébé${told}`);
    expect(await animationNames(baby)).toEqual([]);

    await baby.click();
    await expect(baby.locator('[data-part="heart"]')).toHaveCount(3);
    await expect(baby.locator("[data-reaction]")).toHaveCount(0);
    const names = await animationNames(baby);
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((name) => name.includes("heart-fade"))).toBe(true);
  });
});
