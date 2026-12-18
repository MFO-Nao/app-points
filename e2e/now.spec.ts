import { expect, test, type Page } from "@playwright/test";
import { doneText } from "../src/domain/routine";
import { openChild, signIn } from "./support/auth";
import { LEA } from "./support/children";
import { inEvening, openAt } from "./support/evening";
import { ROUTINE } from "./support/routines";

/** « Maintenant », and what it lists, in order. */
const now = (page: Page) => page.getByRole("region", { name: "Maintenant" });
const items = (page: Page) =>
  now(page).locator(
    ':scope > section, :scope > div:has([data-testid="routine-line"]), :scope > ul > li',
  );
const unfolded = (page: Page) => now(page).getByTestId("routine-card");

/** Two missions, two routines: « Brossage » ends first. */
const BUSY = {
  missions: [
    { child_id: LEA.id, title: "Ranger ta chambre" },
    { child_id: LEA.id, title: "Lire un livre" },
  ],
  routines: [
    { child_id: LEA.id },
    { child_id: LEA.id, name: "Brossage", tasks: ["Haut", "Bas", "Rincer"], ends_minutes: 1230 },
  ],
};

test("« Maintenant » lists the mission of the bubble, the routines ending first, then the others", async ({
  page,
}) => {
  await openAt(page, inEvening(), BUSY);
  await openChild(page);
  await expect(items(page)).toHaveCount(4);
  await expect(items(page).nth(0)).toContainText("Ranger ta chambre");
  await expect(items(page).nth(0).getByRole("button", { name: /Fait/ })).toBeVisible();
  await expect(items(page).nth(1)).toContainText("Brossage");
  await expect(items(page).nth(2)).toContainText(ROUTINE.name);
  await expect(items(page).nth(3)).toContainText("Lire un livre");

  // Only the first routine is unfolded.
  await expect(unfolded(page)).toHaveCount(1);
  await expect(unfolded(page)).toContainText("Brossage");
  // The whole screen stays within 1.3 iPhone heights: installed, the app fills the screen.
  const { height, screen } = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight,
    screen: window.screen.height,
  }));
  expect(height).toBeLessThanOrEqual(screen * 1.3);
});

test("touching a folded routine unfolds it, and folds the one before", async ({ page }) => {
  await openAt(page, inEvening(), BUSY);
  await openChild(page);
  const folded = now(page).getByRole("button", {
    name: `${ROUTINE.name}, ${doneText(0, ROUTINE.tasks.length)}`,
  });
  // VoiceOver reads it with its progress, folded.
  await expect(folded).toHaveAttribute("aria-expanded", "false");
  await folded.click();
  await expect(unfolded(page)).toHaveCount(1);
  await expect(unfolded(page)).toContainText(ROUTINE.name);
  await expect(now(page).getByRole("button", { name: /^Brossage, / })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("a finished routine stays unfolded with its « Bravo », next to the routine unfolded", async ({
  page,
}) => {
  await openAt(page, inEvening(), BUSY);
  await openChild(page);
  for (const task of ["Haut", "Bas", "Rincer"]) {
    await unfolded(page).first().getByRole("checkbox", { name: task }).check();
  }
  await expect(now(page).getByTestId("routine-finished")).toBeVisible();
  await expect(unfolded(page)).toHaveCount(2);
  await expect(unfolded(page).nth(1)).toContainText(ROUTINE.name);
});

test("with nothing waiting, a soft line says so", async ({ page }) => {
  await openAt(page, inEvening(), { routines: [] });
  await openChild(page);
  await expect(now(page)).toContainText(`Rien en attente. Bravo ${LEA.first_name} !`);
});

test("a routine touch that cannot be saved says so in its own card", async ({ page }) => {
  await openAt(page, inEvening(), BUSY);
  await openChild(page);
  await page.route("**/rest/v1/rpc/tick_routine*", (route) =>
    route.fulfill({ status: 500, json: {} }),
  );
  await unfolded(page).getByRole("checkbox", { name: "Haut" }).click();
  await expect(unfolded(page).getByRole("alert")).toBeVisible();
  await expect(now(page).getByRole("alert")).toHaveCount(1);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("the whole screen, for the eye", async ({ page }) => {
  await openAt(page, inEvening(), BUSY);
  await openChild(page);
  await expect(unfolded(page)).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath("now.png"), fullPage: true });
});

test("routines that could not be read say so in « Maintenant », never « Rien en attente »", async ({
  page,
}) => {
  await signIn(page);
  await page.route("**/rest/v1/routines*", (route) => route.fulfill({ status: 500, json: {} }));
  // Read again, failing this time.
  await page.reload();
  await openChild(page);
  await expect(now(page).getByRole("alert")).toContainText("Les routines n'ont pas pu être lues.", {
    timeout: 15_000,
  });
  await expect(now(page)).not.toContainText("Rien en attente");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
