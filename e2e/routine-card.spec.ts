import { expect, test, type Page } from "@playwright/test";
import { localDay } from "../src/domain/routine";
import { listening, openChild, signIn } from "./support/auth";
import { LEA } from "./support/children";
import type { FakeData } from "./support/auth";
import { ROUTINE } from "./support/routines";

/**
 * Half a minute before the evening routine (19:00 to 21:00, every day): today, or yesterday when
 * the test runs before then, so the page's clock is never ahead of the session it was given.
 */
function beforeEvening(): Date {
  const at = new Date();
  at.setHours(18, 59, 30, 0);
  if (at.getTime() > Date.now()) at.setDate(at.getDate() - 1);
  return at;
}

const card = (page: Page) => page.getByRole("region", { name: ROUTINE.name });
const box = (page: Page, gesture: string) => card(page).getByRole("checkbox", { name: gesture });

async function openAt(page: Page, time: Date, data: FakeData = {}) {
  await page.clock.install({ time });
  const fake = await signIn(page, { routines: [{ child_id: LEA.id }], ...data });
  await listening(fake);
  return fake;
}

test("the routine shows at its start, its gestures tick and stay, and it goes at its end", async ({
  page,
}) => {
  const start = beforeEvening();
  const day = localDay(start);
  const fake = await openAt(page, start);
  const [routine] = fake.routines.list;
  await openChild(page);
  await expect(card(page)).toBeHidden();

  // 19:00: the card appears by itself, with its picture, points and end.
  await page.clock.fastForward(31_000);
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText("jusqu'à 21 h");
  await expect(card(page)).toContainText(`${ROUTINE.points} pts`);
  await expect(card(page)).toContainText("0 geste fait sur 2");
  await expect(card(page).locator('svg[data-icon="moon"]')).toHaveAttribute("aria-hidden", "true");

  // A touch ticks, another unticks.
  await box(page, ROUTINE.tasks[0]).click();
  await expect(box(page, ROUTINE.tasks[0])).toBeChecked();
  await expect(card(page)).toContainText("1 geste fait sur 2");
  await expect
    .poll(() => fake.routines.ticks)
    .toEqual([{ routine_id: routine.id, day, task_index: 0 }]);
  await box(page, ROUTINE.tasks[0]).click();
  await expect(box(page, ROUTINE.tasks[0])).not.toBeChecked();
  await expect.poll(() => fake.routines.ticks).toEqual([]);
  await box(page, ROUTINE.tasks[0]).click();
  await expect.poll(() => fake.routines.ticks).toHaveLength(1);

  // The other phone ticks the second gesture.
  const other = { routine_id: routine.id, day, task_index: 1 };
  fake.routines.ticks.push(other);
  fake.realtime.insert(other, "routine_ticks");
  await expect(box(page, ROUTINE.tasks[1])).toBeChecked();
  await expect(card(page)).toContainText("2 gestes faits sur 2");

  // The ticks stay when the app comes back.
  await page.reload();
  await expect(box(page, ROUTINE.tasks[0])).toBeChecked();
  await expect(box(page, ROUTINE.tasks[1])).toBeChecked();

  // 21:00: the card goes by itself, without a word.
  await page.clock.fastForward(2 * 60 * 60_000);
  await expect(card(page)).toBeHidden();
  await expect(page.locator("main:visible").getByRole("alert")).toHaveCount(0);
});

test("routines showing together stack, the one ending first on top", async ({ page }) => {
  const start = beforeEvening();
  start.setMinutes(start.getMinutes() + 1);
  await openAt(page, start, {
    routines: [
      { child_id: LEA.id, name: "Histoire", ends_minutes: 1320 },
      { child_id: LEA.id, name: "Dents", ends_minutes: 1200 },
      { child_id: LEA.id, name: "Demain matin", starts_minutes: 420, ends_minutes: 480 },
    ],
  });
  await openChild(page);
  const cards = page.getByTestId("routine-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("Dents");
  await expect(cards.nth(1)).toContainText("Histoire");
});

test("a routine is not shown on a day it does not come back", async ({ page }) => {
  const start = beforeEvening();
  start.setMinutes(start.getMinutes() + 1);
  // Every day but this one.
  const today = (start.getDay() + 6) % 7;
  await openAt(page, start, { routines: [{ child_id: LEA.id, days: 127 & ~(1 << today) }] });
  await openChild(page);
  await expect(page.getByRole("button", { name: "Donner des points" })).toBeVisible();
  await expect(card(page)).toBeHidden();
});

test("the home card tells the routine showing and its progress", async ({ page }) => {
  const start = beforeEvening();
  start.setMinutes(start.getMinutes() + 1);
  const fake = await openAt(page, start);
  const [routine] = fake.routines.list;
  const progress = page.getByTestId("routine-progress");
  await expect(progress).toHaveText(`Routine : 0/${ROUTINE.tasks.length}`);
  const tick = { routine_id: routine.id, day: localDay(start), task_index: 0 };
  fake.routines.ticks.push(tick);
  fake.realtime.insert(tick, "routine_ticks");
  await expect(progress).toHaveText(`Routine : 1/${ROUTINE.tasks.length}`);
  await expect(page.getByRole("link", { name: new RegExp(`^${LEA.first_name},`) })).toHaveAttribute(
    "aria-label",
    new RegExp(`Routine : 1/${ROUTINE.tasks.length}`),
  );
});

test("a tick that could not be saved is unticked again, with a message", async ({ page }) => {
  const start = beforeEvening();
  start.setMinutes(start.getMinutes() + 1);
  const fake = await openAt(page, start);
  await openChild(page);
  fake.routines.offline = true;
  await box(page, ROUTINE.tasks[0]).click();
  await expect(page.locator("main:visible").getByRole("alert")).toContainText(
    "La case n'a pas pu être enregistrée.",
  );
  await expect(box(page, ROUTINE.tasks[0])).not.toBeChecked();
  fake.routines.offline = false;
  await box(page, ROUTINE.tasks[0]).click();
  await expect(box(page, ROUTINE.tasks[0])).toBeChecked();
  await expect(page.locator("main:visible").getByRole("alert")).toHaveCount(0);
});

test("the routine stays while the creature sleeps", async ({ page }) => {
  const start = beforeEvening();
  start.setMinutes(start.getMinutes() + 1);
  await openAt(page, start, {
    points: [{ child_id: LEA.id, points: 200 }],
    sleeps: [{ child_id: LEA.id, asleep: true }],
  });
  await openChild(page);
  await expect(page.getByRole("button", { name: "Réveiller" })).toBeVisible();
  await expect(card(page)).toBeVisible();
  await box(page, ROUTINE.tasks[0]).click();
  await expect(box(page, ROUTINE.tasks[0])).toBeChecked();
});

test("a message about a tick goes with its card at the routine's end", async ({ page }) => {
  const start = beforeEvening();
  start.setMinutes(start.getMinutes() + 1);
  const fake = await openAt(page, start);
  await openChild(page);
  fake.routines.offline = true;
  await box(page, ROUTINE.tasks[0]).click();
  await expect(page.locator("main:visible").getByRole("alert")).toBeVisible();
  await page.clock.fastForward(2 * 60 * 60_000);
  await expect(card(page)).toBeHidden();
  await expect(page.locator("main:visible").getByRole("alert")).toHaveCount(0);
});
