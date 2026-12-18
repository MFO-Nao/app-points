import { expect, test, type Page } from "@playwright/test";
import {
  DEFAULT_POINTS_PER_GIFT,
  MAX_POINTS_PER_GIFT,
  MAX_RUNNING_MISSIONS,
  MISSION_DURATIONS_MINUTES,
  SPECIES,
} from "../src/config/game";
import { pointsText } from "../src/domain/pointsText";
import { durationLabel, remainingText, runningCountText } from "../src/domain/mission";
import { listening, openChild, signIn, signInToChild } from "./support/auth";
import { openPrepare } from "./support/prepare";
import { LEA } from "./support/children";
import { MISSION } from "./support/missions";

const [SHORTEST] = MISSION_DURATIONS_MINUTES;
const LONGEST = MISSION_DURATIONS_MINUTES[MISSION_DURATIONS_MINUTES.length - 1];

/** The time left of a mission just launched, as the bubble tells it. */
const justLaunched = (minutes: number) => remainingText(new Date(minutes * 60_000), new Date(0));

const bubble = (page: Page) => page.getByRole("region", { name: "Mission", exact: true });
/** The first card of « Maintenant », with the buttons of the mission in the bubble (US-50). */
const card = (page: Page) => page.getByRole("region", { name: "Mission à faire" });

async function openLaunchSheet(page: Page) {
  const sheet = page.getByRole("dialog", { name: "Lancer une mission" });
  await (await openPrepare(page)).getByRole("button", { name: "Lancer une mission" }).click();
  await expect(sheet).toBeVisible();
  return sheet;
}

/** Launches a mission as a parent does: what, how long, how many points, then « Lancer ». */
async function launch(
  page: Page,
  { title, minutes, points }: { title: string; minutes: number; points: number },
) {
  const sheet = await openLaunchSheet(page);
  await sheet.getByLabel("Mission", { exact: true }).fill(title);
  await sheet.getByText(durationLabel(minutes), { exact: true }).click();
  await sheet.getByLabel("Points", { exact: true }).fill(String(points));
  await sheet.getByRole("button", { name: "Lancer" }).click();
  await expect(sheet).toBeHidden();
}

test("a parent launches a mission, which the creature shows in its bubble", async ({ page }) => {
  const fake = await signInToChild(page);
  const points = Math.min(20, MAX_POINTS_PER_GIFT);

  const sheet = await openLaunchSheet(page);
  // Each opening starts afresh, with the points of a gift.
  await expect(sheet.getByLabel("Mission", { exact: true })).toHaveValue("");
  await expect(sheet.getByLabel("Points", { exact: true })).toHaveValue(
    String(DEFAULT_POINTS_PER_GIFT),
  );
  for (const minutes of MISSION_DURATIONS_MINUTES) {
    await expect(sheet.getByRole("radio", { name: durationLabel(minutes) })).toBeAttached();
  }
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  await launch(page, { title: "  Ranger   ta chambre ", minutes: LONGEST, points });

  expect(fake.missions.sent).toEqual([
    { child_id: LEA.id, title: "Ranger ta chambre", points, duration_minutes: LONGEST },
  ]);
  await expect(bubble(page)).toContainText("Ranger ta chambre");
  await expect(bubble(page).getByTestId("mission-points")).toHaveText(pointsText(points));
  await expect(bubble(page).getByTestId("mission-remaining")).toHaveText(justLaunched(LONGEST));
  // The ring of time is full at the start.
  await expect(bubble(page).getByTestId("mission-ring")).toHaveAttribute(
    "data-ratio",
    /^(1|0\.99\d)/,
  );
});

test("a mission needs a title of 60 characters at most", async ({ page }) => {
  const fake = await signInToChild(page);
  const sheet = await openLaunchSheet(page);

  await sheet.getByRole("button", { name: "Lancer" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Écris la mission, en 60 caractères au plus.");
  await sheet.getByLabel("Mission", { exact: true }).fill("a".repeat(61));
  await sheet.getByRole("button", { name: "Lancer" }).click();
  await expect(sheet.getByRole("alert")).toBeVisible();
  expect(fake.missions.sent).toEqual([]);
});

test("a mission that could not be launched keeps what was chosen, to try again", async ({
  page,
}) => {
  const fake = await signInToChild(page);
  await page.route("**/rest/v1/missions*", (route) =>
    route.request().method() === "POST" ? route.abort("internetdisconnected") : route.fallback(),
  );
  const sheet = await openLaunchSheet(page);
  await sheet.getByLabel("Mission", { exact: true }).fill(MISSION.title);
  await sheet.getByRole("button", { name: "Lancer" }).click();

  await expect(sheet.getByRole("alert")).toHaveText(
    "Pas de connexion : la mission n'est pas lancée. Réessaie.",
  );
  await expect(sheet.getByLabel("Mission", { exact: true })).toHaveValue(MISSION.title);
  await page.unroute("**/rest/v1/missions*");
  expect(fake.missions.list).toEqual([]);
});

test("the mission ending first is in the bubble, the others under the creature", async ({
  page,
}) => {
  await signInToChild(page, {
    missions: [
      { child_id: LEA.id, title: "Lire un livre", duration_minutes: LONGEST },
      { child_id: LEA.id, title: "Mettre la table", duration_minutes: SHORTEST },
    ],
  });

  await expect(bubble(page)).toContainText("Mettre la table");
  const others = page.getByRole("list", { name: "Autres missions" });
  await others.getByRole("button", { name: /Lire un livre/ }).click();
  await expect(bubble(page)).toContainText("Lire un livre");
  await expect(others.getByRole("button", { name: /Mettre la table/ })).toBeVisible();
});

test("a child has at most the missions the game allows, and the button says why", async ({
  page,
}) => {
  const missions = Array.from({ length: MAX_RUNNING_MISSIONS }, (_, i) => ({
    child_id: LEA.id,
    title: `Mission ${i + 1}`,
  }));
  const fake = await signInToChild(page, { missions });
  await expect(bubble(page)).toBeVisible();

  const button = (await openPrepare(page)).getByRole("button", { name: "Lancer une mission" });
  await expect(button).toHaveAttribute("aria-disabled", "true");
  await expect(button).toHaveAccessibleDescription(
    `${runningCountText(MAX_RUNNING_MISSIONS)} : c'est le maximum. Attends qu'une mission se termine.`,
  );
  // Announced as disabled, it stays in reach of VoiceOver: a tap only does nothing.
  await button.click({ force: true });
  await expect(page.getByRole("dialog", { name: "Lancer une mission" })).toBeHidden();
  expect(fake.missions.sent).toEqual([]);
});

test("a mission launched on the other phone shows up here, and withdrawing it moves no point", async ({
  page,
}) => {
  const fake = await signInToChild(page);
  await listening(fake);
  await expect(bubble(page)).toBeHidden();

  const row = fake.missions.add({ child_id: LEA.id, title: "Arroser les plantes" });
  fake.realtime.insert(row, "missions");
  await expect(bubble(page)).toContainText("Arroser les plantes", { timeout: 5000 });

  // Withdrawing asks first.
  await card(page).getByRole("button", { name: "Retirer la mission" }).click();
  await card(page).getByRole("button", { name: "Garder" }).click();
  await expect(bubble(page)).toContainText("Arroser les plantes");
  await card(page).getByRole("button", { name: "Retirer la mission" }).click();
  await expect(card(page)).toContainText("Aucun point ne bouge.");
  await card(page).getByRole("button", { name: "Oui, retirer" }).click();
  await expect(bubble(page)).toBeHidden();
  expect(fake.missions.list).toEqual([]);
  expect(fake.points.sent).toEqual([]);
});

test("a mission withdrawn on the other phone leaves this one", async ({ page }) => {
  const fake = await signInToChild(page, {
    missions: [{ child_id: LEA.id, title: "Arroser les plantes" }],
  });
  await listening(fake);
  await expect(bubble(page)).toContainText("Arroser les plantes");

  const [row] = fake.missions.list;
  fake.missions.list.length = 0;
  fake.realtime.remove(row.id, "missions");
  await expect(bubble(page)).toBeHidden({ timeout: 5000 });
});

test("the home page tells how many missions each child has running", async ({ page }) => {
  await signIn(page, {
    missions: [
      { child_id: LEA.id, title: "Lire" },
      // Over: it no longer counts.
      { child_id: LEA.id, title: "Arroser", created_at: "2026-01-01T10:00:00.000Z" },
    ],
  });
  const card = page.getByRole("link", { name: new RegExp(`^${LEA.first_name},`) });
  await expect(card.getByTestId("missions-running")).toHaveText(runningCountText(1));
  await expect(card).toHaveAccessibleName(new RegExp(`${runningCountText(1)}$`));
  await openChild(page);
  await expect(bubble(page)).toContainText("Lire");
});

test("an egg's bubble never tells what is inside the egg", async ({ page }) => {
  await signInToChild(page, { missions: [{ child_id: LEA.id, title: "Lire" }] });
  await expect(bubble(page)).toBeVisible();
  const read = (await bubble(page).innerText()).toLowerCase();
  for (const { label } of SPECIES) expect(read).not.toContain(label.toLowerCase());
  await expect(bubble(page)).toHaveAccessibleName("Mission");
});

test("a mission launched here is seen and withdrawn on the other phone, and leaves this one", async ({
  page,
  browser,
}) => {
  const fake = await signInToChild(page);
  await listening(fake);
  await launch(page, { title: "Nourrir le chat", minutes: SHORTEST, points: MISSION.points });
  const [row] = fake.missions.list;

  // The other parent's phone reads the same mission.
  const other = await browser.newContext({ ...test.info().project.use });
  const otherPage = await other.newPage();
  const otherFake = await signInToChild(otherPage, { missions: [row] });
  await expect(bubble(otherPage)).toContainText("Nourrir le chat");
  await card(otherPage).getByRole("button", { name: "Retirer la mission" }).click();
  await card(otherPage).getByRole("button", { name: "Oui, retirer" }).click();
  await expect(bubble(otherPage)).toBeHidden();
  expect(otherFake.missions.list).toEqual([]);
  await other.close();

  // Realtime tells this phone.
  fake.missions.list.length = 0;
  fake.realtime.remove(row.id, "missions");
  await expect(bubble(page)).toBeHidden({ timeout: 5000 });
  expect(fake.points.sent).toEqual([]);
});

test("a mission is not launched past the limit, when the other phone launched one meanwhile", async ({
  page,
}) => {
  const missions = Array.from({ length: MAX_RUNNING_MISSIONS - 1 }, (_, i) => ({
    child_id: LEA.id,
    title: `Mission ${i + 1}`,
  }));
  const fake = await signInToChild(page, { missions });
  await listening(fake);
  const sheet = await openLaunchSheet(page);
  await sheet.getByLabel("Mission", { exact: true }).fill(MISSION.title);

  fake.realtime.insert(
    fake.missions.add({ child_id: LEA.id, title: "Lancée ailleurs" }),
    "missions",
  );
  await expect(page.getByText("Lancée ailleurs")).toBeAttached({ timeout: 5000 });
  await sheet.getByRole("button", { name: "Lancer" }).click();

  await expect(sheet.getByRole("alert")).toHaveText(
    "Cet enfant a déjà assez de missions en cours.",
  );
  expect(fake.missions.sent).toEqual([]);
});
