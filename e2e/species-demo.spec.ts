import { expect, test, type Page } from "@playwright/test";
import { PALETTES, SPECIES, STAGES, type Species } from "../src/config/game";
import { positions, touch } from "./support/animations";

const [egg, ...hatched] = STAGES;

/** Accessible name of a creature: its kind of egg before hatching, its species after. */
function nameOf(species: Species, color: string, stage: (typeof STAGES)[number], cracked = false) {
  const told = stage.id === egg.id ? species.eggLabel : species.label;
  const crack = cracked ? ", œuf qui va bientôt éclore" : "";
  return `Créature ${color.toLowerCase()}, stade ${stage.label.toLowerCase()}, ${told.toLowerCase()}${crack}`;
}

async function show(page: Page, species: Species) {
  await page.goto("/demo/creature");
  await page.getByRole("radio", { name: species.label }).click();
  await expect(page.getByRole("radio", { name: species.label })).toBeChecked();
}

for (const species of SPECIES) {
  test.describe(species.label, () => {
    test("shows every stage and the cracked egg in every color", async ({ page }) => {
      await show(page, species);
      const image = (name: string) => page.getByRole("img", { name, exact: true });
      for (const { label: color } of PALETTES) {
        for (const stage of STAGES)
          await expect(image(nameOf(species, color, stage))).toBeVisible();
        await expect(image(nameOf(species, color, egg, true))).toBeVisible();
      }
      await expect(page.locator(`svg[data-species="${species.id}"]`)).toHaveCount(
        PALETTES.length * (STAGES.length + 1),
      );
      await expect(page.locator("svg[data-species]")).toHaveCount(
        PALETTES.length * (STAGES.length + 1),
      );
    });

    for (const cracked of [false, true]) {
      test(`wobbles on its base as ${cracked ? "a cracked" : "an"} egg, without hearts`, async ({
        page,
      }) => {
        await show(page, species);
        const name = nameOf(species, PALETTES[0].label, egg, cracked);
        const shell = page.getByRole("button", { name, exact: true });
        const started = await touch(shell);
        await expect.poll(() => started("wobble")).toBe(1);
        expect(await started("heart-rise")).toBe(0);
      });
    }

    for (const stage of hatched) {
      test(`jumps with hearts at the ${stage.id} stage`, async ({ page }) => {
        await show(page, species);
        const name = nameOf(species, PALETTES[0].label, stage);
        const started = await touch(page.getByRole("button", { name, exact: true }));
        await expect.poll(() => started("jump")).toBe(1);
        await expect.poll(() => started("heart-rise")).toBe(3);
      });
    }

    test("keeps its feet on the ground when it breathes, wobbles or jumps", async ({ page }) => {
      await show(page, species);
      for (const stage of STAGES) {
        const name = nameOf(species, PALETTES[0].label, stage);
        const button = page.getByRole("button", { name, exact: true });
        const breathing = await positions(button, '[data-part="breathing"]', "breathe");
        for (const { x, bottom } of breathing) {
          expect(Math.abs(bottom), `feet of ${stage.id} breathing`).toBeLessThan(2);
          expect(Math.abs(x), `${stage.id} breathing`).toBeLessThan(2);
        }
        await button.evaluate((element: HTMLElement) => element.click());
        const isEgg = stage.id === egg.id;
        const reaction = await positions(button, "[data-reaction]", isEgg ? "wobble" : "jump");
        // Units of the drawing, 280 wide: an egg leans on its base, a creature only goes up. The box
        // of a leaning egg goes about 7 under the ground by its corner, not the egg itself.
        for (const { x, bottom } of reaction) {
          expect(Math.abs(x), `${stage.id} reacting`).toBeLessThan(isEgg ? 16 : 5);
          expect(bottom, `feet of ${stage.id} reacting`).toBeLessThan(isEgg ? 8 : 3);
        }
        if (!isEgg) {
          expect(Math.min(...reaction.map(({ bottom }) => bottom))).toBeLessThan(-12);
        }
      }
    });

    test("stays inside its frame at rest", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await show(page, species);
      const [{ label: color }] = PALETTES;
      for (const stage of STAGES) {
        const box = await page
          .getByRole("img", { name: nameOf(species, color, stage), exact: true })
          .evaluate((svg: SVGSVGElement) => {
            // Outlines only: what is clipped (shadows, patterns) is larger than what shows.
            const outlines = [
              ...svg.querySelectorAll(
                '[data-part="breathing"] path, [data-part="breathing"] circle',
              ),
            ]
              .filter((shape) => !shape.closest("[clip-path], clipPath"))
              .map((shape) => shape.getBoundingClientRect());
            const frame = svg.getBoundingClientRect();
            return {
              left: Math.min(...outlines.map((box) => box.left)) - frame.left,
              top: Math.min(...outlines.map((box) => box.top)) - frame.top,
              right: frame.right - Math.max(...outlines.map((box) => box.right)),
              bottom: frame.bottom - Math.max(...outlines.map((box) => box.bottom)),
            };
          });
        for (const [side, margin] of Object.entries(box)) {
          expect(margin, `${side} of ${stage.id}`).toBeGreaterThanOrEqual(0);
        }
      }
    });

    test("hatches from its own egg, moving only transform and opacity", async ({ page }) => {
      await show(page, species);
      await page.getByRole("button", { name: "Voir cette éclosion" }).click();
      const hatching = page.getByRole("img", {
        name: new RegExp(`^Éclosion .*, ${species.eggLabel}$`, "i"),
      });
      await expect(hatching).toBeVisible();

      const animated = await hatching.evaluate((svg) =>
        svg.getAnimations({ subtree: true }).map((animation) => {
          const effect = animation.effect as KeyframeEffect;
          return {
            part: effect.target?.getAttribute("data-part"),
            properties: effect.getKeyframes().flatMap((keyframe) => Object.keys(keyframe)),
          };
        }),
      );
      for (const part of ["shaking-egg", "crack", "egg-top", "egg-bottom", "hatched-baby"]) {
        expect(animated.map((animation) => animation.part)).toContain(part);
      }
      // The egg shakes on its base, and the baby grows from the ground.
      for (const { x, bottom } of await positions(hatching, '[data-part="shaking-egg"]', "shake")) {
        expect(Math.abs(x)).toBeLessThan(12);
        expect(bottom).toBeLessThan(6);
      }
      for (const { bottom } of await positions(hatching, '[data-part="hatched-baby"]', "pop-out")) {
        expect(Math.abs(bottom)).toBeLessThan(3);
      }
      const allowed = ["offset", "easing", "composite", "computedOffset", "transform", "opacity"];
      for (const property of animated.flatMap((animation) => animation.properties)) {
        expect(allowed).toContain(property);
      }
    });
  });
}

test("species stay still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const species of SPECIES) {
    await show(page, species);
    const moving = await page
      .locator("svg[data-species]")
      .evaluateAll((all) => all.flatMap((svg) => svg.getAnimations({ subtree: true })).length);
    expect(moving).toBe(0);
  }
});
