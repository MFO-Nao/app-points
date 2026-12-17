import { expect, test, type Page } from "@playwright/test";
import { STAGES } from "../src/config/game";
import { theme } from "../src/config/theme";
import { SOUNDS } from "../src/features/sound/sounds";
import { fakeAudio } from "./support/audio";
import { listening, openChild, signIn, signInToChild, type FakeData } from "./support/auth";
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
  await expect(page.getByRole("button", { name: "Lancer une mission" })).toBeVisible();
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
