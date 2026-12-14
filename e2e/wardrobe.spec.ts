import { expect, test, type Page } from "@playwright/test";
import { ACCESSORIES } from "../src/config/game";
import { signInToChild } from "./support/auth";
import { LEA } from "./support/children";
import { GIFT } from "./support/points";

const [bow, second] = ACCESSORIES;
const hats = ACCESSORIES.filter((accessory) => accessory.slot === "hat");
const [beanie, crown] = hats;

/** Léa with this total of points, and this outfit chosen. */
function lea(total: number, accessories: string[] = []) {
  return {
    children: [{ ...LEA, accessories }],
    points: [{ child_id: LEA.id, points: total }],
  };
}

/** The end of the creature's name when it wears these accessories. */
const wearing = (...worn: { label: string }[]) =>
  new RegExp(`, avec ${worn.map(({ label }) => label.toLowerCase()).join(", ")}$`);
const creature = (page: Page) => page.getByRole("img", { name: /^Créature / });
const wardrobe = (page: Page) => page.getByRole("list", { name: "Accessoires de Léa" });
const tile = (page: Page, label: string) =>
  wardrobe(page).getByRole("button", { name: label, exact: true });

test("a tap puts an unlocked accessory on, another takes it off, and both are saved", async ({
  page,
}) => {
  const fake = await signInToChild(page, lea(bow.threshold));
  await expect(tile(page, bow.label)).toHaveAttribute("aria-pressed", "false");
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(0);

  await tile(page, bow.label).click();
  await expect(tile(page, bow.label)).toHaveAttribute("aria-pressed", "true");
  await expect(creature(page)).toHaveAccessibleName(wearing(bow));
  await expect(creature(page).locator(`[data-accessory="${bow.id}"]`)).toHaveCount(1);

  await tile(page, bow.label).click();
  await expect(tile(page, bow.label)).toHaveAttribute("aria-pressed", "false");
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(0);
  await expect.poll(() => fake.children.outfits).toEqual([[bow.id], []]);
});

test("locked accessories show the points that unlock them, and cannot be put on", async ({
  page,
}) => {
  await signInToChild(page, lea(second.threshold));
  await expect(wardrobe(page).getByRole("button")).toHaveText([bow.label, second.label]);
  for (const accessory of ACCESSORIES.slice(2)) {
    const locked = wardrobe(page).locator(`[data-accessory="${accessory.id}"]`);
    await expect(locked.getByTestId("threshold")).toHaveText(`${accessory.threshold} pts`);
    await expect(
      locked.getByRole("img", {
        name: `${accessory.label}, verrouillé, à ${accessory.threshold} points`,
      }),
    ).toBeVisible();
    await expect(locked.getByRole("button")).toHaveCount(0);
  }
});

test("the two hats take each other off", async ({ page }) => {
  const fake = await signInToChild(page, lea(crown.threshold, [bow.id]));
  await tile(page, beanie.label).click();
  await tile(page, crown.label).click();

  await expect(tile(page, crown.label)).toHaveAttribute("aria-pressed", "true");
  await expect(tile(page, beanie.label)).toHaveAttribute("aria-pressed", "false");
  await expect(tile(page, bow.label)).toHaveAttribute("aria-pressed", "true");
  await expect(creature(page)).toHaveAccessibleName(wearing(bow, crown));
  await expect.poll(() => fake.children.outfits.at(-1)).toEqual([bow.id, crown.id]);
});

test("an outfit that cannot be saved is put back, with a message", async ({ page }) => {
  await signInToChild(page, lea(bow.threshold));
  await page.route("**/rest/v1/children*", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 500, json: {} })
      : route.fallback(),
  );
  await tile(page, bow.label).click();

  await expect(page.getByRole("alert").filter({ hasText: "tenue" })).toHaveText(
    "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
  );
  await expect(tile(page, bow.label)).toHaveAttribute("aria-pressed", "false");
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(0);
});

test("the saved outfit is worn, except accessories locked again", async ({ page }) => {
  // The second accessory chosen earlier, but a point was undone since: they are locked again.
  await signInToChild(page, lea(second.threshold - GIFT.points, [bow.id, second.id]));
  await expect(creature(page)).toHaveAccessibleName(wearing(bow));
  await expect(tile(page, bow.label)).toHaveAttribute("aria-pressed", "true");
  await expect(
    wardrobe(page).locator(`[data-accessory="${second.id}"]`).getByTestId("threshold"),
  ).toHaveText(`${second.threshold} pts`);
});

test("an outfit changed on the other phone shows when the app comes back", async ({ page }) => {
  const fake = await signInToChild(page, lea(beanie.threshold));
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(0);

  // Chosen on the other phone while this one was in the background.
  fake.children.list[0].accessories = [beanie.id];
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

  await expect(creature(page)).toHaveAccessibleName(wearing(beanie));
  await expect(tile(page, beanie.label)).toHaveAttribute("aria-pressed", "true");
});

test("quick taps are saved in order, so the last outfit is kept", async ({ page }) => {
  const fake = await signInToChild(page, lea(beanie.threshold));
  // The first save is slow to reach the database: the next ones must wait for it.
  let first = true;
  await page.route("**/rest/v1/children*", async (route) => {
    if (route.request().method() === "PATCH" && first) {
      first = false;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await route.fallback();
  });
  await tile(page, bow.label).click();
  await tile(page, beanie.label).click();
  await tile(page, bow.label).click();
  await expect
    .poll(() => fake.children.outfits)
    .toEqual([[bow.id], [bow.id, beanie.id], [beanie.id]]);
  expect(fake.children.list[0].accessories).toEqual([beanie.id]);
});

test("an outfit being saved is kept when the children are read again meanwhile", async ({
  page,
}) => {
  const fake = await signInToChild(page, lea(bow.threshold));
  await expect.poll(() => fake.realtime.joined()).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");
  await page.route("**/rest/v1/children*", async (route) => {
    if (route.request().method() === "PATCH") {
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    return route.fallback();
  });

  const reads: string[] = [];
  page.on("response", (response) => {
    const request = response.request();
    if (request.url().includes("/rest/v1/children") && request.method() === "GET") {
      reads.push(fake.children.outfits.length ? "after the save" : "before the save");
    }
  });
  await tile(page, bow.label).click();
  // A point undone on the other phone: the children are read again.
  fake.realtime.remove("00000000-0000-4000-8000-0000000000e1");

  await expect.poll(() => reads.at(-1), { timeout: 6000 }).toBe("after the save");
  await page.waitForLoadState("networkidle");
  await expect(creature(page)).toHaveAccessibleName(wearing(bow));
  await expect(tile(page, bow.label)).toHaveAttribute("aria-pressed", "true");
});
