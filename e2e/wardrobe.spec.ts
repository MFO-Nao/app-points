import { expect, test, type Page } from "@playwright/test";
import { ACCESSORIES, SLOTS } from "../src/config/game";
import { listening, readSince, signInToChild } from "./support/auth";
import { LEA } from "./support/children";
import { give, GIFT } from "./support/points";
import { openPrepare } from "./support/prepare";
import {
  closeWardrobe,
  expectWardrobe,
  findTile,
  openWardrobe,
  slotButtons,
  tile,
  tiles,
  wardrobe,
  wardrobeLine,
} from "./support/wardrobe";

const [bow, second] = ACCESSORIES;
const hats = ACCESSORIES.filter((accessory) => accessory.slot === "head");
const last = ACCESSORIES[ACCESSORIES.length - 1];
const [hat, otherHat] = hats;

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

test("a tap puts an unlocked accessory on, another takes it off, and both are saved", async ({
  page,
}) => {
  const fake = await signInToChild(page, lea(bow.threshold));
  await openWardrobe(page);
  await expect(tile(page, bow)).toHaveAttribute("aria-pressed", "false");
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(0);
  // The creature stays in sight above the sheet, to be dressed.
  const sheet = (await wardrobe(page).boundingBox())!;
  const seen = (await creature(page).boundingBox())!;
  expect(seen.y).toBeGreaterThanOrEqual(0);
  expect(seen.y + seen.height / 2).toBeLessThanOrEqual(sheet.y);

  await tile(page, bow).click();
  await expect(tile(page, bow)).toHaveAttribute("aria-pressed", "true");
  await expect(creature(page)).toHaveAccessibleName(wearing(bow));
  await expect(creature(page).locator(`[data-accessory="${bow.id}"]`)).toHaveCount(1);

  await tile(page, bow).click();
  await expect(tile(page, bow)).toHaveAttribute("aria-pressed", "false");
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(0);
  await expect.poll(() => fake.children.outfits).toEqual([[bow.id], []]);
});

test("only unlocked accessories and their slots are shown, nothing about the others", async ({
  page,
}) => {
  await signInToChild(page, lea(second.threshold));
  await expectWardrobe(page, [bow, second]);
  await openWardrobe(page);
  for (const { label, threshold } of ACCESSORIES.slice(2)) {
    await expect(page.getByText(label, { exact: true })).toHaveCount(0);
    await expect(page.getByText(`${threshold} pts`, { exact: true })).toHaveCount(0);
  }
  // Easy to touch.
  for (const button of [...(await slotButtons(page).all()), ...(await tiles(page).all())]) {
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("before the first accessory, the « Garde-robe » line is greyed and says why", async ({
  page,
}) => {
  await signInToChild(page, lea(bow.threshold - 1));
  await expectWardrobe(page, []);
  await expect(page.getByTestId("new-dot")).toHaveCount(0);
  // Touched all the same, it opens nothing.
  const line = await wardrobeLine(page);
  await line.click({ force: true });
  await expect(page.getByRole("dialog", { name: "Préparer" })).toBeVisible();
  await expect(wardrobe(page)).toHaveCount(0);
});

test("an accessory unlocked shows a dot on « ＋ » and its line, until the wardrobe is opened", async ({
  page,
}) => {
  await signInToChild(page, lea(bow.threshold - GIFT.points));
  const plus = page.getByRole("button", { name: /^Préparer/ });
  await expect(plus).toHaveAccessibleName("Préparer : mission, routines, garde-robe");
  await expect(plus.getByTestId("new-dot")).toHaveCount(0);
  await give(page);
  await page.getByRole("dialog", { name: "Nouvel accessoire !" }).click();

  await expect(plus.getByTestId("new-dot")).toHaveCount(1);
  await expect(plus).toHaveAccessibleName("Préparer : mission, routines, garde-robe, du nouveau");
  let sheet = await openPrepare(page);
  const line = sheet.getByRole("button", { name: "Garde-robe" });
  await expect(line).toHaveAccessibleDescription("1 accessoire, nouveau");
  await expect(line.getByTestId("new-dot")).toHaveCount(1);
  await line.click();
  await expect(tiles(page)).toHaveText([bow.label]);
  await closeWardrobe(page);

  await expect(plus.getByTestId("new-dot")).toHaveCount(0);
  await expect(plus).toHaveAccessibleName("Préparer : mission, routines, garde-robe");
  sheet = await openPrepare(page);
  await expect(sheet.getByRole("button", { name: "Garde-robe" })).toHaveAccessibleDescription(
    "1 accessoire",
  );
  // Remembered on the phone.
  expect(await page.evaluate(() => localStorage.getItem("eclo.wardrobe-seen.v1"))).toContain(":1");
});

test("the wardrobe opens on the last accessory unlocked, and follows the next one", async ({
  page,
}) => {
  await signInToChild(page, lea(second.threshold - GIFT.points));
  await openWardrobe(page);
  await expect(tiles(page)).toHaveText([bow.label]);
  await findTile(page, bow);
  await closeWardrobe(page);
  await give(page);
  await page.getByRole("dialog", { name: "Nouvel accessoire !" }).click();
  await openWardrobe(page);
  await expect(tiles(page)).toHaveText([second.label]);
});

test("an accessory undone then earned again opens its slot again", async ({ page }) => {
  const fake = await signInToChild(page, lea(second.threshold - GIFT.points));
  await listening(fake);
  const celebration = page.getByRole("dialog", { name: "Nouvel accessoire !" });
  await give(page);
  await celebration.click();
  await openWardrobe(page);
  await expect(tiles(page)).toHaveText([second.label]);
  await findTile(page, bow);

  // Undone on the other phone, then given again.
  fake.realtime.remove(fake.points.events.pop()?.id ?? "");
  // Checked without a tap, which would choose the slot again.
  await expect(slotButtons(page)).toHaveCount(1);
  fake.realtime.insert(fake.points.add({ child_id: LEA.id, points: GIFT.points }));
  await celebration.click();
  await expect(tiles(page)).toHaveText([second.label]);
});

test("one accessory of each slot is worn together", async ({ page }) => {
  const fake = await signInToChild(page, lea(last.threshold));
  const outfit = SLOTS.map(({ id }) => ACCESSORIES.findLast(({ slot }) => slot === id)!);
  for (const accessory of outfit) await (await findTile(page, accessory)).click();
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(SLOTS.length);
  await expect.poll(() => fake.children.outfits.at(-1)).toEqual(outfit.map(({ id }) => id));
});

test("an outfit saved with two accessories of a slot keeps the last one chosen", async ({
  page,
}) => {
  const [first, other] = ACCESSORIES.filter(({ slot }) => slot === "forehead");
  await signInToChild(page, lea(other.threshold, [first.id, other.id]));
  await expect(creature(page)).toHaveAccessibleName(wearing(other));
  await (await findTile(page, first)).click();
  await expect(creature(page)).toHaveAccessibleName(wearing(first));
});

test("two hats take each other off", async ({ page }) => {
  const fake = await signInToChild(page, lea(otherHat.threshold, [bow.id]));
  await (await findTile(page, hat)).click();
  await tile(page, otherHat).click();

  await expect(tile(page, otherHat)).toHaveAttribute("aria-pressed", "true");
  await expect(tile(page, hat)).toHaveAttribute("aria-pressed", "false");
  await expect(creature(page)).toHaveAccessibleName(wearing(bow, otherHat));
  await expect(await findTile(page, bow)).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => fake.children.outfits.at(-1)).toEqual([bow.id, otherHat.id]);
});

test("an outfit that cannot be saved is put back, with a message", async ({ page }) => {
  await signInToChild(page, lea(bow.threshold));
  await page.route("**/rest/v1/children*", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 500, json: {} })
      : route.fallback(),
  );
  await openWardrobe(page);
  await tile(page, bow).click();

  await expect(page.getByRole("alert").filter({ hasText: "tenue" })).toHaveText(
    "Un problème est survenu : la tenue n'est pas enregistrée. Réessaie.",
  );
  await expect(tile(page, bow)).toHaveAttribute("aria-pressed", "false");
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(0);
});

test("the saved outfit is worn, except accessories locked again", async ({ page }) => {
  // The second accessory chosen earlier, but a point was undone since: they are locked again.
  await signInToChild(page, lea(second.threshold - GIFT.points, [bow.id, second.id]));
  await expect(creature(page)).toHaveAccessibleName(wearing(bow));
  await openWardrobe(page);
  await expect(tile(page, bow)).toHaveAttribute("aria-pressed", "true");
  await expectWardrobe(page, [bow]);
});

test("an outfit changed on the other phone shows when the app comes back", async ({ page }) => {
  const fake = await signInToChild(page, lea(hat.threshold));
  await expect(creature(page).locator("[data-accessory]")).toHaveCount(0);

  // Chosen on the other phone while this one was in the background.
  fake.children.list[0].accessories = [hat.id];
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

  await expect(creature(page)).toHaveAccessibleName(wearing(hat));
  await openWardrobe(page);
  await expect(tile(page, hat)).toHaveAttribute("aria-pressed", "true");
});

test("quick taps are saved in order, so the last outfit is kept", async ({ page }) => {
  const fake = await signInToChild(page, lea(hat.threshold));
  // The first save is slow to reach the database: the next ones must wait for it.
  let first = true;
  await page.route("**/rest/v1/children*", async (route) => {
    if (route.request().method() === "PATCH" && first) {
      first = false;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await route.fallback();
  });
  await (await findTile(page, bow)).click();
  await (await findTile(page, hat)).click();
  await (await findTile(page, bow)).click();
  await expect.poll(() => fake.children.outfits).toEqual([[bow.id], [bow.id, hat.id], [hat.id]]);
  expect(fake.children.list[0].accessories).toEqual([hat.id]);
});

test("an outfit being saved is kept when the children are read again meanwhile", async ({
  page,
}) => {
  const fake = await signInToChild(page, lea(bow.threshold));
  await listening(fake);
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
  await openWardrobe(page);
  await tile(page, bow).click();
  // A point undone on the other phone: the children are read again.
  const undone = performance.now();
  fake.realtime.remove("00000000-0000-4000-8000-0000000000e1");

  await expect.poll(() => reads.at(-1), { timeout: 6000 }).toBe("after the save");
  await readSince(fake, undone);
  await expect(creature(page)).toHaveAccessibleName(wearing(bow));
  await expect(tile(page, bow)).toHaveAttribute("aria-pressed", "true");
});
