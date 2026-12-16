import { expect, test, type Page } from "@playwright/test";
import { ACCESSORIES, PALETTES, SPECIES, STAGES, type Species } from "../src/config/game";
import { fullOutfits } from "../src/app/demo/creature/fullOutfits";
import { positions, touch } from "./support/animations";
import { creatureName } from "./support/creature";

/** The species of the demo page, not the creature of its missions below. */
const speciesSection = (page: Page) => page.getByRole("region", { name: "Espèces" });

const [egg, ...hatched] = STAGES;
const outfits = fullOutfits();
/** The end of the creature's name: what it wears, in the order of the accessories. */
const labelOf = (worn: readonly { id: string }[]) =>
  `, avec ${ACCESSORIES.filter(({ id }) => worn.some((one) => one.id === id))
    .map(({ label }) => label.toLowerCase())
    .join(", ")}`;
const slotOf = Object.fromEntries(ACCESSORIES.map(({ id, slot }) => [id, slot]));

/** In the page: what the accessories of a creature hide, and what the frame cuts. */
function inspect(svg: SVGElement, slotOf: Record<string, string>) {
  const frame = svg.getBoundingClientRect();
  const accessoryAt = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest("[data-accessory]")?.getAttribute("data-accessory");
  /** Points spread over the box of an element. */
  const pointsOf = (element: Element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return Array.from({ length: 144 }, (_, index) => ({
      x: left + (width * ((index % 12) + 0.5)) / 12,
      y: top + (height * (Math.floor(index / 12) + 0.5)) / 12,
    }));
  };
  /** Those inside the shape itself, not only inside its box. */
  const pointsIn = (shape: SVGGeometryElement) => {
    const toShape = shape.getScreenCTM()!.inverse();
    return pointsOf(shape).filter(({ x, y }) => {
      const point = new DOMPoint(x, y).matrixTransform(toShape);
      const isFilled = getComputedStyle(shape).fill !== "none" && shape.isPointInFill(point);
      return isFilled || shape.isPointInStroke(point);
    });
  };
  const hidden = ["pupils", "mouth"].flatMap((part) =>
    [...svg.querySelectorAll<SVGGeometryElement>(`[data-part="${part}"] *:not(g)`)].flatMap(
      (shape) =>
        pointsIn(shape)
          .map(({ x, y }) => accessoryAt(x, y))
          // Glasses are meant to be over the eyes, which still show through the holes of the mask.
          .filter((id) => id && !(slotOf[id] === "eyes" && id !== "hero-mask" && part === "pupils"))
          .map((id) => `${part} by ${id}`),
    ),
  );
  const shares: Record<string, number> = {};
  for (const part of ["ears", "horns", "antlers"]) {
    let inside = 0;
    let visible = 0;
    for (const shape of svg.querySelectorAll<SVGGeometryElement>(
      `[data-part="${part}"] path:not(clipPath path)`,
    )) {
      const points = pointsIn(shape);
      inside += points.length;
      visible += points.filter(({ x, y }) => !accessoryAt(x, y)).length;
    }
    if (inside > 0) shares[part] = visible / inside;
  }
  const worn = [...svg.querySelectorAll("[data-accessory]")];
  const cut = worn
    .filter((accessory) => {
      const box = accessory.getBoundingClientRect();
      return (
        box.left < frame.left ||
        box.top < frame.top ||
        box.right > frame.right ||
        box.bottom > frame.bottom
      );
    })
    .map((accessory) => accessory.getAttribute("data-accessory"));
  return { hidden: [...new Set(hidden)], cut, shares, accessories: worn.length };
}

async function show(page: Page, species: Species) {
  await page.goto("/demo/creature");
  await page.getByRole("radio", { name: species.label }).click();
  await expect(page.getByRole("radio", { name: species.label })).toBeChecked();
}

for (const species of SPECIES) {
  test.describe(species.label, () => {
    test("shows every stage and the cracked egg in every color", async ({ page }) => {
      // Hundreds of creatures breathing at once would keep the phone busy: only their shapes count here.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await show(page, species);
      const image = (name: string) => speciesSection(page).getByRole("img", { name, exact: true });
      for (const color of PALETTES) {
        for (const stage of STAGES)
          await expect(image(creatureName(species, color, stage))).toBeVisible();
        await expect(image(creatureName(species, color, egg, { cracked: true }))).toBeVisible();
      }
      const bare = PALETTES.length * (STAGES.length + 1);
      const dressed = (ACCESSORIES.length + outfits.length) * hatched.length;
      for (const drawn of [`svg[data-species="${species.id}"]`, "svg[data-species]"]) {
        await expect(speciesSection(page).locator(drawn)).toHaveCount(bare + dressed);
      }
    });

    for (const cracked of [false, true]) {
      test(`wobbles on its base as ${cracked ? "a cracked" : "an"} egg, without hearts`, async ({
        page,
      }) => {
        await show(page, species);
        const name = creatureName(species, PALETTES[0], egg, { cracked });
        const shell = speciesSection(page).getByRole("button", { name, exact: true });
        const started = await touch(shell);
        await expect.poll(() => started("wobble")).toBe(1);
        expect(await started("heart-rise")).toBe(0);
      });
    }

    for (const stage of hatched) {
      test(`jumps with hearts at the ${stage.id} stage`, async ({ page }) => {
        await show(page, species);
        const name = creatureName(species, PALETTES[0], stage);
        const started = await touch(
          speciesSection(page).getByRole("button", { name, exact: true }),
        );
        await expect.poll(() => started("jump")).toBe(1);
        await expect.poll(() => started("heart-rise")).toBe(3);
      });
    }

    test("keeps its feet on the ground when it breathes, wobbles or jumps", async ({ page }) => {
      await show(page, species);
      for (const stage of STAGES) {
        const name = creatureName(species, PALETTES[0], stage);
        const button = speciesSection(page).getByRole("button", { name, exact: true });
        const breathing = await positions(button, '[data-part="breathing"]', "breathe");
        for (const { x, bottom } of breathing) {
          expect(Math.abs(bottom), `feet of ${stage.id} breathing`).toBeLessThan(2);
          expect(Math.abs(x), `${stage.id} breathing`).toBeLessThan(2);
        }
        const isEgg = stage.id === egg.id;
        const reaction = await positions(button, "[data-reaction]", isEgg ? "wobble" : "jump", {
          touching: true,
        });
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
      const [color] = PALETTES;
      for (const stage of STAGES) {
        const box = await speciesSection(page)
          .getByRole("img", { name: creatureName(species, color, stage), exact: true })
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

    for (const stage of hatched) {
      test(`wears every accessory at the ${stage.id} stage, alone and together, without hiding its face`, async ({
        page,
      }) => {
        // Every accessory and outfit is measured one by one: about 10 s alone, more beside other tests.
        test.slow();
        await page.emulateMedia({ reducedMotion: "reduce" });
        await show(page, species);
        for (const worn of [...ACCESSORIES.map((accessory) => [accessory]), ...outfits]) {
          const name = creatureName(species, PALETTES[0], stage) + labelOf(worn);
          const creature = speciesSection(page).getByRole("img", { name, exact: true });
          await creature.scrollIntoViewIfNeeded();
          const { hidden, cut, shares, accessories } = await creature.evaluate(inspect, slotOf);
          const where = `${worn.map(({ id }) => id).join("+")} at ${stage.id}`;
          expect(accessories, where).toBe(worn.length);
          expect(hidden, `hidden by ${where}`).toEqual([]);
          expect(cut, `cut by the frame: ${where}`).toEqual([]);
          // Ears, horns and antlers still stand out around a hat.
          for (const [part, share] of Object.entries(shares)) {
            expect(share, `${part} with ${where}`).toBeGreaterThan(0.4);
          }
        }
      });
    }

    test("wears each accessory where its slot is", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await show(page, species);
      for (const stage of hatched) {
        for (const { id, slot } of ACCESSORIES) {
          const name = creatureName(species, PALETTES[0], stage) + labelOf([{ id }]);
          const { eyes, mouth, worn } = await speciesSection(page)
            .getByRole("img", { name, exact: true })
            .evaluate((svg) => {
              const unit = svg.getBoundingClientRect().width / 280;
              const middle = (selector: string) => {
                const box = svg.querySelector(selector)!.getBoundingClientRect();
                return {
                  x: (box.left + box.right) / 2 / unit,
                  y: (box.top + box.bottom) / 2 / unit,
                };
              };
              return {
                eyes: middle('[data-part="pupils"]'),
                mouth: middle('[data-part="mouth"]'),
                worn: middle("[data-accessory]"),
              };
            });
          const where = `${id} at ${stage.id}`;
          // Units of the drawing, 280 wide.
          if (slot === "eyes") {
            expect(Math.abs(worn.x - eyes.x), where).toBeLessThan(2);
            expect(Math.abs(worn.y - eyes.y), where).toBeLessThan(4);
          } else if (slot === "neck") {
            expect(worn.y, where).toBeGreaterThan(mouth.y);
          } else {
            expect(worn.y, where).toBeLessThan(eyes.y);
            // On the side of the forehead, or in the middle of the head.
            if (slot === "forehead") expect(worn.x - eyes.x, where).toBeGreaterThan(15);
            else expect(Math.abs(worn.x - eyes.x), where).toBeLessThan(8);
          }
        }
      }
    });

    test("keeps its accessories on when it breathes and jumps", async ({ page }) => {
      await show(page, species);
      for (const stage of hatched) {
        const name = creatureName(species, PALETTES[0], stage) + labelOf(outfits[0]);
        const button = speciesSection(page).getByRole("button", { name, exact: true });
        // On the head, far from the feet: what is at the feet hardly moves when it breathes.
        const shapes = '[data-accessory="glasses"] *';
        const breathing = await positions(button, '[data-part="breathing"]', "breathe", { shapes });
        expect(Math.max(...breathing.map(({ bottom }) => bottom))).toBeGreaterThan(0.1);
        const jump = await positions(button, "[data-reaction]", "jump", { touching: true, shapes });
        expect(Math.min(...jump.map(({ bottom }) => bottom)), stage.id).toBeLessThan(-12);
      }
    });

    test("hatches from its own egg, moving only transform and opacity", async ({ page }) => {
      await show(page, species);
      await page.getByRole("button", { name: "Voir l'éclosion" }).click();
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
    const moving = await speciesSection(page)
      .locator("svg[data-species]")
      .evaluateAll((all) => all.flatMap((svg) => svg.getAnimations({ subtree: true })).length);
    expect(moving).toBe(0);
  }
});
