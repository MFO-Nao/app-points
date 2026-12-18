import { expect, test, type Page } from "@playwright/test";
import { MAX_POINTS_PER_GIFT, STAGES } from "../src/config/game";
import { shortPointsText } from "../src/domain/pointsText";
import { finishedText, localDay } from "../src/domain/routine";
import { openChild } from "./support/auth";
import { LEA } from "./support/children";
import { inEvening, openAt } from "./support/evening";
import { ROUTINE } from "./support/routines";

const [, BABY] = STAGES;

const card = (page: Page) => page.getByRole("region", { name: ROUTINE.name });
const box = (page: Page, gesture: string) => card(page).getByRole("checkbox", { name: gesture });
const total = (page: Page) => page.getByTestId("total");
const BRAVO = finishedText(LEA.first_name, ROUTINE.name, ROUTINE.points);

async function tickAll(page: Page) {
  for (const gesture of ROUTINE.tasks) await box(page, gesture).click();
}

test("the last gesture finishes the routine: stars, a dance, « +N », then the points", async ({
  page,
}) => {
  const fake = await openAt(page, inEvening());
  await openChild(page);
  await expect(total(page)).toHaveText(shortPointsText(0));
  await tickAll(page);

  await expect(page.getByTestId("routine-stars")).toBeAttached();
  await expect(page.getByTestId("routine-plus")).toHaveText(`+${ROUTINE.points}`);
  await expect(page.locator("[data-reaction]")).toHaveAttribute("data-reaction", /joy|dance/);
  // The points come once the stars have flown, and only once.
  await expect(total(page)).toHaveText(shortPointsText(ROUTINE.points));
  await expect(page.getByTestId("routine-stars")).toHaveCount(0);
  expect(fake.points.events).toEqual([
    expect.objectContaining({
      category_id: "routine",
      reason: ROUTINE.name,
      points: ROUTINE.points,
      routine_day: localDay(inEvening()),
    }),
  ]);

  // Until its end, the card congratulates, and its gestures stay ticked.
  await expect(card(page)).toContainText(BRAVO);
  for (const gesture of ROUTINE.tasks) {
    await expect(box(page, gesture)).toBeChecked();
    await expect(box(page, gesture)).toBeDisabled();
  }
  await page.reload();
  await expect(card(page)).toContainText(BRAVO);
  await expect(total(page)).toHaveText(shortPointsText(ROUTINE.points));
});

test("the history tells the routine, and undoing its points unticks the last gesture", async ({
  page,
}) => {
  const fake = await openAt(page, inEvening());
  await openChild(page);
  await tickAll(page);
  await expect(total(page)).toHaveText(shortPointsText(ROUTINE.points));

  await page.getByRole("link", { name: "Historique" }).click();
  const row = page.getByRole("list", { name: "Points de Léa" }).getByRole("listitem").first();
  await expect(row).toContainText("Routine : routine du soir");
  const [reward] = fake.points.events;
  await row.getByRole("button", { name: /^Annuler/ }).click();
  await expect(row).toBeHidden();
  // Realtime tells every phone, this one too, that the points went.
  fake.realtime.remove(reward.id);

  await page.getByRole("link", { name: "Retour à Léa" }).click();
  await expect(total(page)).toHaveText(shortPointsText(0));
  await expect(box(page, ROUTINE.tasks[1])).not.toBeChecked();
  await expect(box(page, ROUTINE.tasks[0])).toBeChecked();
  await expect(card(page)).not.toContainText("Bravo");

  // Finished again, it gives its points again.
  await box(page, ROUTINE.tasks[1]).click();
  await expect(total(page)).toHaveText(shortPointsText(ROUTINE.points));
  await expect(card(page)).toContainText(BRAVO);
  expect(fake.points.events).toHaveLength(1);
});

test("a last gesture that could not be sent stays unticked, to try again", async ({ page }) => {
  const fake = await openAt(page, inEvening());
  await openChild(page);
  await box(page, ROUTINE.tasks[0]).click();
  await expect.poll(() => fake.routines.ticks).toHaveLength(1);
  fake.routines.offline = true;
  await box(page, ROUTINE.tasks[1]).click();
  await expect(page.locator("main:visible").getByRole("alert")).toContainText(/réessaie/i);
  await expect(box(page, ROUTINE.tasks[1])).not.toBeChecked();
  await expect(card(page)).not.toContainText("Bravo");
  await expect(total(page)).toHaveText(shortPointsText(0));

  fake.routines.offline = false;
  await box(page, ROUTINE.tasks[1]).click();
  await expect(total(page)).toHaveText(shortPointsText(ROUTINE.points));
  await expect(card(page)).toContainText(BRAVO);
  await expect(page.locator("main:visible").getByRole("alert")).toHaveCount(0);
});

test("with reduced motion, « +N » only fades, without stars", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAt(page, inEvening());
  await openChild(page);
  await tickAll(page);
  await expect(page.getByTestId("routine-stars")).toBeHidden();
  await expect(total(page)).toHaveText(shortPointsText(ROUTINE.points));
  await expect(card(page)).toContainText(BRAVO);
});

test("a routine finished on the other phone shows finished here, with its points", async ({
  page,
}) => {
  const start = inEvening();
  const fake = await openAt(page, start);
  await openChild(page);
  const [routine] = fake.routines.list;
  const day = localDay(start);
  for (const task_index of ROUTINE.tasks.keys()) {
    const tick = { routine_id: routine.id, day, task_index };
    fake.routines.ticks.push(tick);
    fake.realtime.insert(tick, "routine_ticks");
  }
  const event = fake.points.add({
    child_id: LEA.id,
    category_id: "routine",
    reason: ROUTINE.name,
    points: ROUTINE.points,
    routine_id: routine.id,
    routine_day: day,
  });
  fake.realtime.insert(event);
  await expect(card(page)).toContainText(BRAVO);
  await expect(total(page)).toHaveText(shortPointsText(ROUTINE.points));
});

test("a routine worth enough to hatch the egg is celebrated after its stars", async ({ page }) => {
  const points = Math.min(BABY.threshold, MAX_POINTS_PER_GIFT);
  test.skip(points < BABY.threshold, "a routine cannot hatch the egg with these game values");
  await openAt(page, inEvening(), { routines: [{ child_id: LEA.id, points }] });
  await openChild(page);
  await tickAll(page);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(total(page)).toHaveText(shortPointsText(points));
});
