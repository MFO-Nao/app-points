import { expect, test } from "@playwright/test";
import { MAX_RUNNING_MISSIONS, POOP_DELAY_MINUTES } from "../src/config/game";
import { runningCountText } from "../src/domain/mission";
import { openChild } from "./support/auth";
import { LEA } from "./support/children";
import { inEvening, openAt } from "./support/evening";
import { openPrepare } from "./support/prepare";

const ago = (minutes: number) => new Date(inEvening().getTime() - minutes * 60_000).toISOString();

/** Everything at once: two missions, two routines, two poops, a hatched creature with gifts. */
const EVERYTHING = {
  points: [{ child_id: LEA.id, points: 210 }],
  missions: [
    { child_id: LEA.id, title: "Ranger ta chambre" },
    { child_id: LEA.id, title: "Lire un livre" },
  ],
  routines: [
    { child_id: LEA.id },
    { child_id: LEA.id, name: "Brossage", tasks: ["Haut", "Bas", "Rincer"], ends_minutes: 1230 },
  ],
  meals: [
    { child_id: LEA.id, eaten_at: ago(POOP_DELAY_MINUTES + 5) },
    { child_id: LEA.id, eaten_at: ago(POOP_DELAY_MINUTES + 10) },
  ],
};

test("« Donner des points » stays under the thumb, even with everything at once", async ({
  page,
}) => {
  await openAt(page, inEvening(), EVERYTHING);
  await openChild(page);
  const give = page.getByRole("button", { name: "Donner des points" });
  await expect(give).toBeInViewport();
  await expect(page.getByRole("button", { name: "Préparer : mission, routines" })).toBeInViewport();

  // Scrolled to the bottom, the bar is still there, and hides nothing.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(give).toBeInViewport();
  const bar = await page.getByTestId("action-bar").boundingBox();
  const last = await page.getByRole("region", { name: "Accessoires" }).boundingBox();
  expect(last!.y + last!.height).toBeLessThanOrEqual(bar!.y + 1);

  await give.click();
  await expect(page.getByRole("dialog", { name: "Donner des points" })).toBeVisible();
});

test("« ＋ » tells the missions running and the routines, and opens their sheets", async ({
  page,
}) => {
  // Fewer missions than the most, so another can be launched.
  const running = Math.min(EVERYTHING.missions.length, MAX_RUNNING_MISSIONS - 1);
  await openAt(page, inEvening(), {
    ...EVERYTHING,
    missions: EVERYTHING.missions.slice(0, running),
  });
  await openChild(page);
  let sheet = await openPrepare(page);
  const launch = sheet.getByRole("button", { name: "Lancer une mission" });
  await expect(launch).toHaveAccessibleDescription(
    running > 0 ? runningCountText(running) : "Aucune en cours",
  );
  await expect(sheet.getByRole("button", { name: "Routines" })).toHaveAccessibleDescription(
    "2 routines",
  );
  await launch.click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Lancer une mission" })).toBeVisible();
  await page.keyboard.press("Escape");

  sheet = await openPrepare(page);
  await sheet.getByRole("button", { name: "Routines" }).click();
  await expect(page.getByRole("dialog", { name: `Routines de ${LEA.first_name}` })).toBeVisible();
});

test("a child without missions nor routines sees both lines all the same", async ({ page }) => {
  await openAt(page, inEvening(), { routines: [] });
  await openChild(page);
  const sheet = await openPrepare(page);
  await expect(
    sheet.getByRole("button", { name: "Lancer une mission" }),
  ).toHaveAccessibleDescription("Aucune en cours");
  await expect(sheet.getByRole("button", { name: "Routines" })).toHaveAccessibleDescription(
    "Aucune routine",
  );
});
