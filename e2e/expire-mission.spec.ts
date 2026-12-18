import { expect, test, type Page } from "@playwright/test";
import { MAX_RUNNING_MISSIONS, MISSION_DURATIONS_MINUTES } from "../src/config/game";
import { shortPointsText } from "../src/domain/pointsText";
import { remainingText } from "../src/domain/mission";
import { listening, signIn, signInToChild } from "./support/auth";
import { openPrepare } from "./support/prepare";
import { LEA } from "./support/children";
import type { FakeMission } from "./support/missions";

const [SHORTEST] = MISSION_DURATIONS_MINUTES;
const LONGEST = MISSION_DURATIONS_MINUTES[MISSION_DURATIONS_MINUTES.length - 1];

const bubble = (page: Page) => page.getByRole("region", { name: "Mission", exact: true });
/** The first card of « Maintenant », with the buttons of the mission in the bubble (US-50). */
const card = (page: Page) => page.getByRole("region", { name: "Mission à faire" });
const total = (page: Page) => page.getByTestId("total");

/** The time left of a mission just started, as the bubble tells it. */
const justStarted = (minutes: number) => remainingText(new Date(minutes * 60_000), new Date(0));

/** Signs in to Léa with the page's clock in the test's hands. */
async function openWithClock(page: Page, missions: FakeMission[]) {
  await page.clock.install({ time: new Date() });
  return signInToChild(page, { missions });
}

test("at the end of its time, a mission stops: no point, no failure, and it can be relaunched", async ({
  page,
}) => {
  const fake = await openWithClock(page, [
    { child_id: LEA.id, title: "Ranger ta chambre", duration_minutes: SHORTEST },
  ]);
  await expect(bubble(page).getByTestId("mission-remaining")).toHaveText(justStarted(SHORTEST));

  // The time passes, on the phone and in the database alike.
  fake.missions.shift(SHORTEST * 60_000 + 1000);
  await page.clock.fastForward(SHORTEST * 60_000 + 1000);

  await expect(bubble(page).getByTestId("mission-remaining")).toHaveText("Le temps est passé");
  await expect(bubble(page).locator("[data-expired]")).toBeVisible();
  await expect(card(page).getByRole("button", { name: "Mission accomplie" })).toHaveCount(0);
  await expect(total(page)).toHaveText(shortPointsText(0));
  expect((await page.locator("body").innerText()).toLowerCase()).not.toContain("échec");
  expect(fake.points.sent).toEqual([]);

  await card(page).getByRole("button", { name: "Relancer" }).click();
  // Started again on the database's clock, a few seconds ahead of the page's.
  await expect(bubble(page).locator("[data-expired]")).toHaveCount(0);
  await expect(bubble(page).getByTestId("mission-remaining")).not.toHaveText("Le temps est passé");
  await expect(card(page).getByRole("button", { name: "Mission accomplie" })).toBeVisible();
  expect(fake.missions.relaunched).toHaveLength(1);
  expect(fake.missions.list).toHaveLength(1);
});

test("a parent closes a mission whose time has passed", async ({ page }) => {
  const fake = await signInToChild(page, {
    missions: [{ child_id: LEA.id, title: "Arroser", created_at: "2026-01-01T10:00:00.000Z" }],
  });
  await expect(bubble(page).getByTestId("mission-remaining")).toHaveText("Le temps est passé");
  await card(page).getByRole("button", { name: "Fermer" }).click();
  await expect(bubble(page)).toBeHidden();
  expect(fake.missions.list).toEqual([]);
  expect(fake.points.sent).toEqual([]);
});

test("a mission over no longer counts among those running, but relaunching it needs room", async ({
  page,
}) => {
  const running = Array.from({ length: MAX_RUNNING_MISSIONS - 1 }, (_, i) => ({
    child_id: LEA.id,
    title: `Mission ${i + 1}`,
    duration_minutes: LONGEST,
  }));
  const fake = await signInToChild(page, {
    missions: [
      { child_id: LEA.id, title: "Passée", created_at: "2026-01-01T10:00:00.000Z" },
      ...running,
    ],
  });
  const launch = (await openPrepare(page)).getByRole("button", { name: "Lancer une mission" });
  await expect(launch).not.toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");

  // One more running: the child is at the most, the mission over waits.
  await listening(fake);
  fake.realtime.insert(
    fake.missions.add({ child_id: LEA.id, title: "Encore", duration_minutes: LONGEST }),
    "missions",
  );
  await expect(page.getByText("Encore", { exact: true })).toBeAttached({ timeout: 5000 });
  await openPrepare(page);
  await expect(launch).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  await page
    .getByRole("list", { name: "Autres missions" })
    .getByRole("button", { name: /Passée/ })
    .click();
  const relaunch = card(page).getByRole("button", { name: "Relancer" });
  await expect(relaunch).toHaveAttribute("aria-disabled", "true");
  await relaunch.click({ force: true });
  expect(fake.missions.relaunched).toEqual([]);
});

test("a phone that has not seen the time pass cannot complete the mission: the database refuses", async ({
  page,
}) => {
  const fake = await openWithClock(page, [{ child_id: LEA.id, duration_minutes: SHORTEST }]);
  await expect(bubble(page)).toBeVisible();
  // Over in the database, while this phone's clock is behind.
  fake.missions.shift(SHORTEST * 60_000 + 1000);
  await card(page).getByRole("button", { name: "Mission accomplie" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "temps" })).toHaveText(
    "Le temps de cette mission est passé.",
  );
  await expect(total(page)).toHaveText(shortPointsText(0));
  expect(fake.points.events).toEqual([]);
});

test("a mission relaunched on the other phone runs again here", async ({ page }) => {
  const fake = await signInToChild(page, {
    missions: [{ child_id: LEA.id, title: "Lire", created_at: "2026-01-01T10:00:00.000Z" }],
  });
  await listening(fake);
  await expect(bubble(page).getByTestId("mission-remaining")).toHaveText("Le temps est passé");
  const [mission] = fake.missions.list;
  mission.created_at = new Date().toISOString();
  mission.ends_at = new Date(Date.now() + mission.duration_minutes * 60_000).toISOString();
  fake.realtime.update(mission, "missions");
  await expect(card(page).getByRole("button", { name: "Mission accomplie" })).toBeVisible({
    timeout: 5000,
  });
});

test("the home page counts only the missions still running", async ({ page }) => {
  await signIn(page, {
    missions: [{ child_id: LEA.id, title: "Passée", created_at: "2026-01-01T10:00:00.000Z" }],
  });
  const card = page.getByRole("link", { name: new RegExp(`^${LEA.first_name},`) });
  await expect(card).toBeVisible();
  await expect(card.getByTestId("missions-running")).toHaveCount(0);
});

test("a mission ending sooner, launched on the other phone, takes the bubble", async ({ page }) => {
  const fake = await signInToChild(page, {
    missions: [{ child_id: LEA.id, title: "Lire un livre", duration_minutes: LONGEST }],
  });
  await expect(bubble(page)).toContainText("Lire un livre");
  await listening(fake);
  fake.realtime.insert(
    fake.missions.add({ child_id: LEA.id, title: "Ranger ta chambre", duration_minutes: SHORTEST }),
    "missions",
  );
  await expect(bubble(page)).toContainText("Ranger ta chambre", { timeout: 5000 });
  await expect(page.getByRole("list", { name: "Autres missions" })).toContainText("Lire un livre");
});

test("a mission over while another runs joins the others, where a tap shows it again", async ({
  page,
}) => {
  const fake = await openWithClock(page, [
    { child_id: LEA.id, title: "Ranger ta chambre", duration_minutes: SHORTEST },
    { child_id: LEA.id, title: "Lire un livre", duration_minutes: LONGEST },
  ]);
  await expect(bubble(page)).toContainText("Ranger ta chambre");

  fake.missions.shift(SHORTEST * 60_000 + 1000);
  await page.clock.fastForward(SHORTEST * 60_000 + 1000);

  await expect(bubble(page)).toContainText("Lire un livre");
  const over = page
    .getByRole("list", { name: "Autres missions" })
    .getByRole("button", { name: /Ranger ta chambre/ });
  await expect(over).toContainText("temps passé");
  await over.click();
  await expect(bubble(page).getByTestId("mission-remaining")).toHaveText("Le temps est passé");
  await expect(card(page).getByRole("button", { name: "Relancer" })).toBeVisible();
});

test("closing a mission without network says it is not closed, and keeps it", async ({ page }) => {
  const fake = await signInToChild(page, {
    missions: [{ child_id: LEA.id, title: "Arroser", created_at: "2026-01-01T10:00:00.000Z" }],
  });
  // Only the first DELETE fails: the reads of the missions meanwhile go through.
  let cut = false;
  await page.route("**/rest/v1/missions*", (route) => {
    if (cut || route.request().method() !== "DELETE") return route.fallback();
    cut = true;
    return route.abort();
  });
  await card(page).getByRole("button", { name: "Fermer" }).click();
  await expect(card(page).getByRole("alert")).toHaveText(
    "Pas de connexion : la mission n'est pas fermée. Réessaie.",
  );
  expect(fake.missions.list).toHaveLength(1);
  await card(page).getByRole("button", { name: "Fermer" }).click();
  await expect(bubble(page)).toBeHidden();
});
