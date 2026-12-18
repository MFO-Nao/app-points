import { expect, test, type Page } from "@playwright/test";
import { POOP_DELAY_MINUTES } from "../src/config/game";
import { openChild, signIn, signInToChild } from "./support/auth";
import { LEA } from "./support/children";
import { inEvening, openAt } from "./support/evening";

const ago = (minutes: number) => new Date(inEvening().getTime() - minutes * 60_000).toISOString();

/** Everything at once: two missions, two routines, two poops, a hatched creature with gifts. */
const EVERYTHING = {
  points: [{ child_id: LEA.id, points: 210 }],
  missions: [
    { child_id: LEA.id, title: "Ranger ta chambre" },
    { child_id: LEA.id, title: "Lire un livre" },
  ],
  routines: [{ child_id: LEA.id }],
  meals: [
    { child_id: LEA.id, eaten_at: ago(POOP_DELAY_MINUTES + 5) },
    { child_id: LEA.id, eaten_at: ago(POOP_DELAY_MINUTES + 10) },
  ],
};

const creature = (page: Page) => page.getByRole("img", { name: /^Créature / });
const scene = (page: Page) => page.locator("main:visible").getByTestId("scene");

test("with everything at once, the creature, its mission, its poops and its care show without scrolling", async ({
  page,
}) => {
  await openAt(page, inEvening(), EVERYTHING);
  await openChild(page);
  await expect(page.getByRole("button", { name: "Nettoyer le caca" })).toHaveCount(2);
  for (const shown of [
    creature(page),
    page.getByRole("region", { name: "Mission", exact: true }),
    page.getByRole("button", { name: "Mission accomplie" }),
    page.getByRole("button", { name: "Retirer la mission" }),
    ...(await page.getByRole("button", { name: "Nettoyer le caca" }).all()),
    page.getByRole("button", { name: "Nourrir" }),
    page.getByRole("button", { name: "Dormir" }),
  ]) {
    await expect(shown).toBeInViewport({ ratio: 1 });
  }
  // The care buttons are discs of 48 px, on either side of the creature.
  const feed = (await page.getByRole("button", { name: "Nourrir" }).boundingBox())!;
  const sleep = (await page.getByRole("button", { name: "Dormir" }).boundingBox())!;
  const body = (await creature(page).boundingBox())!;
  expect(feed.x + feed.width / 2).toBeLessThan(body.x + body.width / 2);
  expect(sleep.x + sleep.width / 2).toBeGreaterThan(body.x + body.width / 2);
  for (const disc of await page
    .getByRole("region", { name: "Soins" })
    .locator("button > span:first-child")
    .all()) {
    expect((await disc.boundingBox())!.height).toBe(48);
  }
  await page.screenshot({ path: test.info().outputPath("everything.png") });
});

test("the scene keeps its height, with or without a mission", async ({ page }) => {
  const fake = await signInToChild(page, { points: [{ child_id: LEA.id, points: 210 }] });
  const without = (await scene(page).boundingBox())!.height;
  await page.evaluate(() => window.scrollTo(0, 0));
  fake.realtime.insert(
    fake.missions.add({ child_id: LEA.id, title: "Ranger ta chambre" }),
    "missions",
  );
  await expect(page.getByRole("region", { name: "Mission", exact: true })).toBeVisible();
  expect((await scene(page).boundingBox())!.height).toBe(without);
  await expect(creature(page)).toBeInViewport({ ratio: 1 });
});

test("asleep, « Nourrir » goes and « Dormir » becomes « Réveiller », in the same place", async ({
  page,
}) => {
  await signInToChild(page, { points: [{ child_id: LEA.id, points: 210 }] });
  const sleep = page.getByRole("button", { name: "Dormir" });
  const before = (await sleep.boundingBox())!;
  await sleep.click();
  const wake = page.getByRole("button", { name: "Réveiller" });
  await expect(wake).toBeVisible();
  await expect(page.getByRole("button", { name: /^Nourrir/ })).toHaveCount(0);
  const after = (await wake.boundingBox())!;
  expect([after.x, after.y]).toEqual([before.x, before.y]);
});

test("the progression holds in three lines at most", async ({ page }) => {
  await signInToChild(page, { points: [{ child_id: LEA.id, points: 210 }] });
  const progression = page.getByRole("region", { name: "Progression" });
  await expect(progression).toBeVisible();
  const lines = await progression.evaluate((section) =>
    [...section.children].reduce((count, child) => {
      const height = child.getBoundingClientRect().height;
      const line = parseFloat(getComputedStyle(child).lineHeight) || height;
      return count + Math.max(1, Math.round(height / Math.max(line, 1)));
    }, 0),
  );
  expect(lines).toBeLessThanOrEqual(3);
});

test("a long first name keeps the total on one line, and the page from sliding sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const firstName = "Maximilien-Alexandre";
  await signIn(page, {
    children: [{ ...LEA, first_name: firstName }],
    points: [{ child_id: LEA.id, points: 1210 }],
  });
  await openChild(page, firstName);
  const total = page.locator("main:visible").getByTestId("total");
  const lineHeight = await total.evaluate((pill) => parseFloat(getComputedStyle(pill).lineHeight));
  expect((await total.boundingBox())!.height).toBeLessThan(lineHeight * 2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await expect(page.getByRole("link", { name: "Historique" })).toBeInViewport({ ratio: 1 });
});

test("VoiceOver meets the creature before its care", async ({ page }) => {
  await signInToChild(page, { points: [{ child_id: LEA.id, points: 210 }] });
  const order = await scene(page).evaluate((element) =>
    [...element.querySelectorAll('[role="img"], section[aria-label="Soins"]')].map(
      (found) => found.getAttribute("aria-label")?.split(" ")[0] ?? found.tagName,
    ),
  );
  const creatureAt = order.findIndex((name) => name.startsWith("Créature"));
  expect(creatureAt).toBeGreaterThanOrEqual(0);
  expect(order.indexOf("Soins")).toBeGreaterThan(creatureAt);
});
