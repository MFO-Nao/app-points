import { expect, test, type Page } from "@playwright/test";
import { PAST_CATEGORIES } from "../src/config/game";
import { REASON_MAX_LENGTH } from "../src/domain/gift";
import { openChild, signIn, type FakeAuth } from "./support/auth";
import { LEA } from "./support/children";
import type { FakePointEvent } from "./support/points";

const OTHER_PARENT = "00000000-0000-4000-8000-000000000002";
const tidy = { points: 12, reason: "Chambre bien rangée" };
const listening = { points: 5, reason: "A écouté du premier coup" };
const heart = { points: 8, reason: "Coup de cœur du soir" };

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const point = (gift: { points: number; reason: string }, extra: Partial<FakePointEvent> = {}) => ({
  child_id: LEA.id,
  ...gift,
  ...extra,
});

const rows = (page: Page) =>
  page.getByRole("list", { name: "Points de Léa" }).getByRole("listitem");
const undoButtons = (page: Page) => page.getByRole("button", { name: /^Annuler/ });

async function openHistory(page: Page, points: FakePointEvent[]): Promise<FakeAuth> {
  const fake = await signIn(page, { points });
  await openChild(page);
  await page.getByRole("link", { name: "Historique" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Historique de Léa" })).toBeVisible();
  return fake;
}

test("the history lists date, reason, points and parent, newest first", async ({ page }) => {
  await openHistory(page, [
    point(tidy, { given_by: OTHER_PARENT, given_at: minutesAgo(24 * 60 + 30) }),
    point(listening, { given_by: OTHER_PARENT, given_at: minutesAgo(30) }),
    point(heart, { given_at: minutesAgo(1) }),
  ]);

  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).nth(0)).toContainText(heart.reason);
  await expect(rows(page).nth(0)).toContainText(`+${heart.points}`);
  await expect(rows(page).nth(0)).toContainText("Toi");
  await expect(rows(page).nth(1)).toContainText(listening.reason);
  await expect(rows(page).nth(1)).toContainText("L'autre parent");
  await expect(rows(page).nth(2)).toContainText(tidy.reason);
  // A date, whatever today is: « Aujourd'hui », « Hier » or the day, then the time.
  await expect(rows(page).nth(0)).toContainText(/(Aujourd'hui|Hier) \d\d:\d\d/);
});

test("a long reason is shown in full", async ({ page }) => {
  // A long word has nowhere to break.
  for (const reason of [
    "Mot ".repeat(REASON_MAX_LENGTH / 4).trim(),
    "m".repeat(REASON_MAX_LENGTH),
  ]) {
    await openHistory(page, [point({ ...heart, reason })]);
    const text = rows(page).getByText(reason);
    await expect(text).toBeVisible();
    const { cut, outside } = await text.evaluate((element) => ({
      cut:
        element.scrollWidth > element.clientWidth + 1 &&
        getComputedStyle(element).overflow !== "visible",
      outside: element.getBoundingClientRect().right > window.innerWidth,
    }));
    expect({ cut, outside }).toEqual({ cut: false, outside: false });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    );
    await page.evaluate(() => localStorage.clear());
  }
});

test("points given by category, before the reason was written, keep their label", async ({
  page,
}) => {
  await openHistory(
    page,
    PAST_CATEGORIES.map(({ id }, index) => ({
      child_id: LEA.id,
      category_id: id,
      points: 10,
      given_at: minutesAgo(10 + index),
    })),
  );
  await expect(rows(page)).toHaveCount(PAST_CATEGORIES.length);
  for (const [index, { label }] of PAST_CATEGORIES.entries()) {
    await expect(rows(page).nth(index)).toContainText(label);
  }
});

test("only this parent's points of less than 5 minutes can be undone", async ({ page }) => {
  await openHistory(page, [
    point(tidy, { given_at: minutesAgo(6) }),
    point(listening, { given_by: OTHER_PARENT, given_at: minutesAgo(1) }),
    point(heart, { given_at: minutesAgo(0.5) }),
  ]);
  await expect(rows(page)).toHaveCount(3);
  await expect(undoButtons(page)).toHaveCount(1);
  await expect(
    rows(page)
      .nth(0)
      .getByRole("button", { name: /^Annuler/ }),
  ).toBeVisible();
});

test("undoing a point removes it and lowers the total", async ({ page }) => {
  const fake = await openHistory(page, [point(tidy), point(heart)]);
  await rows(page)
    .nth(0)
    .getByRole("button", { name: /^Annuler/ })
    .click();

  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).nth(0)).toContainText(tidy.reason);
  expect(fake.points.events).toHaveLength(1);

  await page.getByRole("link", { name: "Retour à Léa" }).click();
  await expect(page.getByTestId("total")).toHaveText(`${tidy.points} pts`);
});

test("the undo button goes away by itself after 5 minutes", async ({ page }) => {
  await page.clock.install();
  await openHistory(page, [point(heart)]);
  await expect(undoButtons(page)).toHaveCount(1);

  await page.clock.fastForward("05:01");

  await expect(undoButtons(page)).toHaveCount(0);
  await expect(rows(page)).toHaveCount(1);
});

test("an undo the database refuses says it is too late, and the point stays", async ({ page }) => {
  await openHistory(page, [point(heart)]);
  // The database's clock decides: here it finds the window over.
  await page.route("**/rest/v1/point_events*", (route) =>
    route.request().method() === "DELETE" ? route.fulfill({ json: [] }) : route.fallback(),
  );
  await undoButtons(page).click();

  await expect(page.getByRole("alert").filter({ hasText: "Trop tard" })).toHaveText(
    "Trop tard pour annuler ce point.",
  );
  await expect(rows(page)).toHaveCount(1);
});

test("older points come page by page", async ({ page }) => {
  await openHistory(
    page,
    Array.from({ length: 35 }, (_, index) => point(tidy, { given_at: minutesAgo(100 + index) })),
  );
  await expect(rows(page)).toHaveCount(30);
  await page.getByRole("button", { name: "Voir plus" }).click();
  await expect(rows(page)).toHaveCount(35);
  await expect(page.getByRole("button", { name: "Voir plus" })).toHaveCount(0);
});

test("a point undone on the other phone leaves this history too", async ({ page }) => {
  const fake = await openHistory(page, [
    point(tidy, { given_by: OTHER_PARENT }),
    point(heart, { given_by: OTHER_PARENT }),
  ]);
  await expect.poll(() => fake.realtime.joined()).toBeGreaterThan(0);
  await expect(rows(page)).toHaveCount(2);

  const undone = fake.points.events.pop();
  fake.realtime.remove(undone?.id ?? "");

  await expect(rows(page)).toHaveCount(1, { timeout: 5000 });
  await expect(rows(page).nth(0)).toContainText(tidy.reason);
});

test("a child without points says so", async ({ page }) => {
  await openHistory(page, []);
  await expect(page.getByText("Pas encore de points pour Léa.")).toBeVisible();
});
