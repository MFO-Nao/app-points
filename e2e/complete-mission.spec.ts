import { expect, test, type Page, type Route } from "@playwright/test";
import { MISSION_CATEGORY } from "../src/features/history/historyLabels";
import { MAX_POINTS_PER_GIFT, MISSION_DURATIONS_MINUTES, STAGES } from "../src/config/game";
import { shortPointsText } from "../src/domain/pointsText";
import { listening, signInToChild } from "./support/auth";
import { LEA } from "./support/children";
import { MISSION } from "./support/missions";

const [SHORTEST] = MISSION_DURATIONS_MINUTES;
const LONGEST = MISSION_DURATIONS_MINUTES[MISSION_DURATIONS_MINUTES.length - 1];
const [, BABY] = STAGES;

const bubble = (page: Page) => page.getByRole("region", { name: "Mission", exact: true });
/** The first card of « Maintenant », with the buttons of the mission in the bubble (US-50). */
const card = (page: Page) => page.getByRole("region", { name: "Mission à faire" });
const total = (page: Page) => page.getByTestId("total");
const done = (page: Page) => card(page).getByRole("button", { name: "Mission accomplie" });

/** Points a child already has, so the mission's points never reach a new stage by themselves. */
const START = 0;

test("a child touches « Mission accomplie »: confetti, a dance, then the promised points", async ({
  page,
}) => {
  const fake = await signInToChild(page, {
    missions: [
      {
        child_id: LEA.id,
        title: "Ranger ta chambre",
        points: MISSION.points,
        duration_minutes: SHORTEST,
      },
      { child_id: LEA.id, title: "Lire un livre", duration_minutes: LONGEST },
    ],
  });
  await expect(total(page)).toHaveText(shortPointsText(START));
  await expect(bubble(page)).toContainText("Ranger ta chambre");

  await done(page).click();

  await expect(page.getByTestId("mission-confetti")).toBeAttached();
  await expect(page.locator("[data-reaction]")).toHaveAttribute("data-reaction", /joy|dance/);
  // The points come once the bubble has burst, and only once.
  await expect(total(page)).toHaveText(shortPointsText(START + MISSION.points));
  expect(fake.missions.completed).toHaveLength(1);
  // The next mission takes the bubble.
  await expect(bubble(page)).toContainText("Lire un livre");
  await expect(page.getByTestId("mission-confetti")).toHaveCount(0);
});

test("the history tells the mission, and undoing its points puts the mission back", async ({
  page,
}) => {
  const fake = await signInToChild(page, {
    missions: [{ child_id: LEA.id, title: "Ranger ta chambre" }],
  });
  await listening(fake);
  await done(page).click();
  await expect(total(page)).toHaveText(shortPointsText(MISSION.points));
  await expect(bubble(page)).toBeHidden();

  await page.getByRole("link", { name: "Historique" }).click();
  const row = page.getByRole("list", { name: "Points de Léa" }).getByRole("listitem").first();
  await expect(row).toContainText("Mission : ranger ta chambre");
  const [reward] = fake.points.events;
  await row.getByRole("button", { name: /^Annuler/ }).click();
  await expect(row).toBeHidden();
  // Realtime tells every phone, this one too, that the points went.
  fake.realtime.remove(reward.id);

  await page.getByRole("link", { name: "Retour à Léa" }).click();
  await expect(total(page)).toHaveText(shortPointsText(0));
  await expect(bubble(page)).toContainText("Ranger ta chambre", { timeout: 5000 });
});

test("a quick double tap rewards the mission once", async ({ page }) => {
  const fake = await signInToChild(page, { missions: [{ child_id: LEA.id }] });
  await done(page).dblclick();
  await expect(total(page)).toHaveText(shortPointsText(MISSION.points));
  expect(fake.missions.completed).toHaveLength(1);
  expect(fake.points.events.filter(({ mission_id }) => mission_id)).toHaveLength(1);
});

test("points that could not be sent leave the mission running, to try again", async ({ page }) => {
  const fake = await signInToChild(page, { missions: [{ child_id: LEA.id }] });
  const offline = (route: Route) => route.abort("internetdisconnected");
  await page.route("**/rest/v1/rpc/complete_mission*", offline);
  await done(page).click();
  await expect(card(page).getByRole("alert")).toHaveText(
    "Pas de connexion : les points ne sont pas donnés. Réessaie.",
  );
  await expect(total(page)).toHaveText(shortPointsText(0));
  await page.unroute("**/rest/v1/rpc/complete_mission*", offline);
  await done(page).click();
  await expect(total(page)).toHaveText(shortPointsText(MISSION.points));
  expect(fake.points.events).toHaveLength(1);
});

test("a mission done on the other phone leaves this one, and its points come", async ({ page }) => {
  const fake = await signInToChild(page, { missions: [{ child_id: LEA.id }] });
  await listening(fake);
  const [mission] = fake.missions.list;
  const reward = fake.points.add({
    child_id: LEA.id,
    category_id: MISSION_CATEGORY,
    reason: mission.title,
    points: mission.points,
    mission_id: mission.id,
  });
  fake.realtime.insert(reward);
  await expect(bubble(page)).toBeHidden({ timeout: 5000 });
  await expect(total(page)).toHaveText(shortPointsText(MISSION.points));
});

test("with reduced motion, the bubble only fades, without confetti", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInToChild(page, { missions: [{ child_id: LEA.id }] });
  await done(page).click();
  await expect(page.getByTestId("mission-confetti")).toBeHidden();
  await expect(total(page)).toHaveText(shortPointsText(MISSION.points));
  await expect(bubble(page)).toBeHidden();
});

test("a mission worth enough to hatch the egg is celebrated after its burst", async ({ page }) => {
  const points = Math.min(BABY.threshold, MAX_POINTS_PER_GIFT);
  test.skip(points < BABY.threshold, "a gift cannot hatch the egg with these game values");
  await signInToChild(page, { missions: [{ child_id: LEA.id, points }] });
  await done(page).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(total(page)).toHaveText(shortPointsText(points));
});

test("a mission the other phone already did leaves with its message, not on the next one", async ({
  page,
}) => {
  const fake = await signInToChild(page, {
    missions: [
      { child_id: LEA.id, title: "Ranger ta chambre", duration_minutes: SHORTEST },
      { child_id: LEA.id, title: "Lire un livre", duration_minutes: LONGEST },
    ],
  });
  const [first] = fake.missions.list;
  await expect(bubble(page)).toContainText(first.title);
  // The other phone completes it just as this one is touched: this one has not heard of it yet.
  await page.route(
    "**/rest/v1/rpc/complete_mission*",
    (route) => {
      fake.points.add({
        child_id: LEA.id,
        category_id: MISSION_CATEGORY,
        reason: first.title,
        points: first.points,
        mission_id: first.id,
      });
      return route.fallback();
    },
    { times: 1 },
  );
  await done(page).click();

  // The points from the other phone may hatch the egg: its dialog hides the screen from the
  // accessibility tree, so the bubble and the message are found by their markup and text.
  const message = "Cette mission est déjà accomplie : ses points sont donnés.";
  const card = page.locator('section[aria-label="Mission"]');
  await expect(card).toContainText("Lire un livre");
  await expect(page.getByText(message)).toBeVisible();
  await expect(card.getByText(message)).toHaveCount(0);
  expect(fake.points.events).toHaveLength(1);
});
