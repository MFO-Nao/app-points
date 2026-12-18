import { expect, test, type Page } from "@playwright/test";
import { STAGES } from "../src/config/game";
import { theme } from "../src/config/theme";
import { SOUNDS } from "../src/features/sound/sounds";
import { fakeAudio } from "./support/audio";
import { listening, openChild, signIn, signInToChild, type FakeData } from "./support/auth";
import { openPrepare } from "./support/prepare";
import { closeWardrobe, openWardrobe } from "./support/wardrobe";
import { LEA } from "./support/children";
import { give } from "./support/points";

const [, baby, small] = STAGES;

const hatched = (data: FakeData = {}): FakeData => ({
  points: [{ child_id: LEA.id, points: baby.threshold }],
  ...data,
});

const sleepButton = (page: Page) => page.getByRole("button", { name: "Dormir" });
const wakeButton = (page: Page) => page.getByRole("button", { name: "Réveiller" });
const creature = (page: Page) => page.getByRole("button", { name: /Créature / });
const night = (page: Page) => page.locator("html[data-night]");
const statusBar = (page: Page) => page.locator('meta[name="theme-color"]').getAttribute("content");

test("puts the creature to bed in night mode, then wakes it up in the day", async ({ page }) => {
  const audio = await fakeAudio(page);
  const fake = await signInToChild(page, hatched());
  await expect(night(page)).toHaveCount(0);

  await sleepButton(page).click();
  await expect(night(page)).toHaveCount(1);
  await expect(page.getByTestId("night-sky")).toBeVisible();
  await expect(creature(page)).toHaveAccessibleName(new RegExp(`^${LEA.first_name} dort\\. `));
  await expect(page.locator('[data-part="asleep"] [data-part="closed-eyes"]')).toHaveCount(1);
  await expect(page.locator('[data-part="zzz"]')).toHaveCount(1);
  await expect(page.getByRole("status")).toHaveText(`Bonne nuit ! ${LEA.first_name} dort.`);
  expect(await statusBar(page)).toBe(theme.night.background);
  // While it sleeps, it is not fed.
  await expect(page.getByRole("button", { name: /^Nourrir/ })).toHaveCount(0);
  await expect.poll(() => fake.sleeps.asked).toEqual([{ child: LEA.id, asleep: true }]);
  await expect.poll(async () => audio.played()).toEqual(SOUNDS.night.map((note) => note.frequency));

  await wakeButton(page).click();
  await expect(night(page)).toHaveCount(0);
  await expect(page.locator('[data-part="asleep"]')).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText(`Bonjour ! ${LEA.first_name} se réveille.`);
  await expect(page.locator('[data-reaction="wake"]')).toHaveCount(1);
  expect(await statusBar(page)).toBe(theme.background);
  await expect(page.getByRole("button", { name: /^Nourrir/ })).toBeVisible();
  // As often as the child likes.
  await sleepButton(page).click();
  await expect(night(page)).toHaveCount(1);
  await expect.poll(() => fake.sleeps.asked).toHaveLength(3);
});

test("a touch does not wake it: one heart flies", async ({ page }) => {
  await signInToChild(page, hatched({ sleeps: [{ child_id: LEA.id, asleep: true }] }));
  await expect(night(page)).toHaveCount(1);
  await creature(page).click();
  await expect(page.locator('[data-part="heart"]')).toHaveCount(1);
  await expect(page.locator("[data-reaction]")).toHaveCount(0);
  await expect(night(page)).toHaveCount(1);
});

test("points and missions stay possible at night", async ({ page }) => {
  const fake = await signInToChild(page, hatched({ sleeps: [{ child_id: LEA.id, asleep: true }] }));
  await give(page);
  await expect.poll(() => fake.points.events.length).toBe(2);
  await expect(night(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^Préparer/ })).toBeVisible();
});

test("a celebration wakes the creature before it shows", async ({ page }) => {
  const fake = await signInToChild(page, {
    points: [{ child_id: LEA.id, points: small.threshold - 1 }],
    sleeps: [{ child_id: LEA.id, asleep: true }],
  });
  await listening(fake);
  await expect(night(page)).toHaveCount(1);
  fake.realtime.insert(fake.points.add({ child_id: LEA.id, points: 1 }));
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(night(page)).toHaveCount(0);
  await expect.poll(() => fake.sleeps.asked).toEqual([{ child: LEA.id, asleep: false }]);
});

test("the other phone goes to night and back, without reloading", async ({ page }) => {
  const fake = await signInToChild(page, hatched());
  await listening(fake);
  fake.realtime.insert(fake.sleeps.set(LEA.id, true), "sleeps");
  await expect(night(page)).toHaveCount(1);
  await expect(wakeButton(page)).toBeVisible();
  fake.realtime.update(fake.sleeps.set(LEA.id, false), "sleeps");
  await expect(night(page)).toHaveCount(0);
  await expect(sleepButton(page)).toBeVisible();
});

test("the home stays in day mode, with a little moon on the card", async ({ page }) => {
  await signIn(page, hatched({ sleeps: [{ child_id: LEA.id, asleep: true }] }));
  const card = page.getByRole("link", { name: new RegExp(`^${LEA.first_name},`) });
  await expect(card.getByTestId("asleep")).toBeVisible();
  await expect(card).toHaveAccessibleName(/\. Dort$/);
  await expect(night(page)).toHaveCount(0);

  await openChild(page);
  await expect(night(page)).toHaveCount(1);
  await page.getByRole("link", { name: "Retour aux enfants" }).click();
  await expect(night(page)).toHaveCount(0);
});

test("an egg never sleeps", async ({ page }) => {
  await signInToChild(page, { sleeps: [{ child_id: LEA.id, asleep: true }] });
  await expect(night(page)).toHaveCount(0);
  await expect(sleepButton(page)).toHaveCount(0);
});

test("a poop is cleaned at night too", async ({ page }) => {
  const fake = await signInToChild(
    page,
    hatched({
      sleeps: [{ child_id: LEA.id, asleep: true }],
      meals: [{ child_id: LEA.id, eaten_at: new Date(Date.now() - 86_400_000).toISOString() }],
    }),
  );
  await page.getByRole("button", { name: "Nettoyer le caca" }).click();
  await expect.poll(() => fake.meals.cleaned).toHaveLength(1);
  await expect(night(page)).toHaveCount(1);
});

test("going to bed that cannot be saved comes back to day, with a message", async ({ page }) => {
  await signInToChild(page, hatched());
  await page.route("**/rest/v1/rpc/set_asleep*", (route) => route.abort(), { times: 1 });
  await sleepButton(page).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    "Pas de connexion : ta créature ne s'est pas couchée. Réessaie.",
  );
  await expect(night(page)).toHaveCount(0);
  await sleepButton(page).click();
  await expect(night(page)).toHaveCount(1);
});

test("with reduced motion, the z and the stars stay still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInToChild(page, hatched({ sleeps: [{ child_id: LEA.id, asleep: true }] }));
  const moving = await page.evaluate(
    () => document.getAnimations().filter((animation) => animation.playState === "running").length,
  );
  expect(moving).toBe(0);
});

/**
 * The lowest contrast (WCAG) of the texts on the screen, each blended over the first opaque
 * background found from it up the page. Drawings (SVG) paint their own colours and are left out.
 */
async function lowestContrast(page: Page) {
  return page.evaluate(() => {
    // The browser turns any CSS colour (rgb, color-mix, oklab…) into sRGB bytes on a canvas.
    const context = document.createElement("canvas").getContext("2d", {
      willReadFrequently: true,
    })!;
    const rgba = (color: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return { r, g, b, a: a / 255 };
    };
    const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const [R, G, B] = [r, g, b].map((value) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * R + 0.7152 * G + 0.0722 * B;
    };
    const ground = (element: Element) => {
      for (let at: Element | null = element; at; at = at.parentElement) {
        const color = rgba(getComputedStyle(at).backgroundColor);
        if (color.a > 0.5) return color;
      }
      return rgba(getComputedStyle(document.documentElement).backgroundColor);
    };
    let lowest = { ratio: Infinity, text: "" };
    for (const element of document.querySelectorAll("main *, [role=dialog] *")) {
      if (element instanceof SVGElement) continue;
      const own = [...element.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      );
      const field = element instanceof HTMLInputElement && element.value !== "";
      if (!own && !field) continue;
      if (element.getBoundingClientRect().width === 0) continue;
      if (element.closest("[aria-hidden=true], .sr-only")) continue;
      const style = getComputedStyle(element);
      if (style.visibility === "hidden") continue;
      const under = ground(element);
      const text = rgba(style.color);
      const alpha = text.a * Number(style.opacity);
      const seen = {
        r: text.r * alpha + under.r * (1 - alpha),
        g: text.g * alpha + under.g * (1 - alpha),
        b: text.b * alpha + under.b * (1 - alpha),
      };
      const [high, low] = [luminance(seen), luminance(under)].sort((x, y) => y - x);
      const ratio = (high + 0.05) / (low + 0.05);
      if (ratio < lowest.ratio)
        lowest = { ratio, text: (element.textContent?.trim() || "(field)").slice(0, 40) };
    }
    return lowest;
  });
}

const AA = 4.5;

test("every text stays readable at night (AA), sheets included", async ({ page }) => {
  await signInToChild(page, {
    points: [{ child_id: LEA.id, points: STAGES[STAGES.length - 1].threshold }],
    sleeps: [{ child_id: LEA.id, asleep: true }],
  });
  await expect(night(page)).toHaveCount(1);
  await expect(page.getByTestId("action-bar")).toBeVisible();
  expect((await lowestContrast(page)).ratio).toBeGreaterThanOrEqual(AA);

  await openWardrobe(page);
  expect((await lowestContrast(page)).ratio).toBeGreaterThanOrEqual(AA);
  await closeWardrobe(page);

  await page.getByRole("button", { name: "Donner des points" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("textbox").first().fill("A rangé sa chambre");
  expect((await lowestContrast(page)).ratio).toBeGreaterThanOrEqual(AA);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  await (await openPrepare(page)).getByRole("button", { name: "Lancer une mission" }).click();
  await expect(page.getByRole("dialog", { name: "Lancer une mission" })).toBeVisible();
  expect((await lowestContrast(page)).ratio).toBeGreaterThanOrEqual(AA);
});

test("a celebration tries to wake the creature only once, even when it cannot be saved", async ({
  page,
}) => {
  const fake = await signInToChild(page, {
    points: [{ child_id: LEA.id, points: small.threshold - 1 }],
    sleeps: [{ child_id: LEA.id, asleep: true }],
  });
  await listening(fake);
  let tries = 0;
  await page.route("**/rest/v1/rpc/set_asleep*", (route) => {
    tries++;
    return route.abort();
  });
  fake.realtime.insert(fake.points.add({ child_id: LEA.id, points: 1 }));
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect.poll(() => tries).toBe(1);
  // The failed wake-up puts it back to bed: it must not try again while the celebration shows.
  await page.waitForTimeout(1500);
  expect(tries).toBe(1);
});
