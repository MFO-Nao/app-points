import { expect, test, type Page } from "@playwright/test";
import { pointsText } from "../src/components/ui/pointsText";
import { DEFAULT_POINTS_PER_GIFT, MISSION_DURATIONS_MINUTES } from "../src/config/game";
import { remainingText } from "../src/domain/mission";

const [SHORTEST] = MISSION_DURATIONS_MINUTES;

/** The demo page's missions, without an account: nothing is saved. */
async function openDemo(page: Page) {
  await page.goto("/demo/creature");
  const section = page.getByRole("region", { name: "Missions" });
  await expect(section.getByRole("region", { name: "Mission", exact: true })).toBeVisible();
  return section;
}

const bubble = (section: ReturnType<Page["getByRole"]>) =>
  section.getByRole("region", { name: "Mission", exact: true });

test("the demo shows a mission done: confetti, a dance, then its points", async ({ page }) => {
  const section = await openDemo(page);
  await expect(bubble(section).getByTestId("mission-remaining")).toHaveText(
    remainingText(new Date(SHORTEST * 60_000), new Date(0)),
  );
  await bubble(section).getByRole("button", { name: "Mission accomplie" }).click();
  await expect(section.getByTestId("mission-confetti")).toBeAttached();
  await expect(section.locator("[data-reaction]")).toHaveAttribute("data-reaction", /dance|joy/);
  await expect(section.getByRole("status").filter({ hasText: "pour la créature" })).toHaveText(
    `Mission accomplie : ${pointsText(DEFAULT_POINTS_PER_GIFT)} pour la créature.`,
  );
  await expect(bubble(section)).toBeHidden();

  await section.getByRole("button", { name: "Nouvelle mission" }).click();
  await expect(bubble(section).getByRole("button", { name: "Mission accomplie" })).toBeVisible();
});

test("the demo lets the time pass, then relaunches or closes the mission", async ({ page }) => {
  const section = await openDemo(page);
  await section.getByRole("button", { name: "Faire passer le temps" }).click();
  await expect(bubble(section).getByTestId("mission-remaining")).toHaveText("Le temps est passé");
  await expect(bubble(section).getByRole("button", { name: "Mission accomplie" })).toHaveCount(0);

  await bubble(section).getByRole("button", { name: "Relancer" }).click();
  await expect(bubble(section).getByTestId("mission-remaining")).toHaveText(
    remainingText(new Date(SHORTEST * 60_000), new Date(0)),
  );

  await section.getByRole("button", { name: "Faire passer le temps" }).click();
  await bubble(section).getByRole("button", { name: "Fermer" }).click();
  await expect(bubble(section)).toBeHidden();
  await expect(section.getByRole("status")).toHaveText("Mission fermée : aucun point ne bouge.");
  await section.getByRole("button", { name: "Nouvelle mission" }).click();
  await expect(bubble(section).getByRole("button", { name: "Mission accomplie" })).toBeVisible();
});

test("a parent withdraws the demo mission while it runs", async ({ page }) => {
  const section = await openDemo(page);
  await bubble(section).getByRole("button", { name: "Retirer la mission" }).click();
  await bubble(section).getByRole("button", { name: "Oui, retirer" }).click();
  await expect(bubble(section)).toBeHidden();
  await expect(section.getByRole("status")).toHaveText("Mission retirée : aucun point ne bouge.");
});

test("the demo talks to no server but the app: nothing is saved", async ({ page, baseURL }) => {
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL!).origin) elsewhere.push(request.url());
  });
  const section = await openDemo(page);
  await bubble(section).getByRole("button", { name: "Mission accomplie" }).click();
  await section.getByRole("button", { name: "Nouvelle mission" }).click();
  await section.getByRole("button", { name: "Faire passer le temps" }).click();
  await bubble(section).getByRole("button", { name: "Relancer" }).click();
  await section.getByRole("button", { name: "Faire passer le temps" }).click();
  await bubble(section).getByRole("button", { name: "Fermer" }).click();
  await expect(section.getByRole("status")).toBeVisible();
  expect(elsewhere).toEqual([]);
});

test("a demo mission over by itself is closed, not withdrawn", async ({ page }) => {
  await page.clock.install({ time: new Date() });
  const section = await openDemo(page);
  await page.clock.fastForward(SHORTEST * 60_000 + 1000);
  await expect(bubble(section).getByTestId("mission-remaining")).toHaveText("Le temps est passé");
  await expect(section.getByRole("button", { name: "Faire passer le temps" })).toHaveCount(0);
  await bubble(section).getByRole("button", { name: "Fermer" }).click();
  await expect(section.getByRole("status")).toHaveText("Mission fermée : aucun point ne bouge.");
});
