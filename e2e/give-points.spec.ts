import { expect, test, type Locator, type Page } from "@playwright/test";
import { pointsText, shortPointsText } from "../src/components/ui/pointsText";
import { MAX_POINTS_PER_GIFT, STAGES } from "../src/config/game";
import { REASON_MAX_LENGTH } from "../src/domain/gift";
import { signInToChild, type FakeAuth } from "./support/auth";
import { LEA } from "./support/children";
import { give, GIFT, openSheet } from "./support/points";

const [egg, baby, small] = STAGES;
const gauge = (page: Page) => page.getByRole("progressbar");
const total = (page: Page) => page.getByTestId("total");
const points = (sheet: Locator) => sheet.getByLabel("Nombre de points");
const reason = (sheet: Locator) => sheet.getByLabel("Motif");
const send = (sheet: Locator) => sheet.getByRole("button", { name: "Donner" });

let fake: FakeAuth;

test.beforeEach(async ({ page }) => {
  fake = await signInToChild(page);
});

test("a parent gives points with a reason, finds it in the history, and undoes it", async ({
  page,
}) => {
  await expect(total(page)).toHaveText("0 pt");
  // Any number, not only tens; below the first threshold, so that no celebration opens.
  const points = Math.min(MAX_POINTS_PER_GIFT, baby.threshold - 1);
  const gift = { points, reason: "A aidé à ranger les courses" };

  await give(page, gift);

  await expect(page.getByRole("dialog", { name: "Donner des points" })).toBeHidden();
  await expect(total(page)).toHaveText(`${gift.points} pts`);
  await page.getByRole("link", { name: "Historique" }).click();
  const row = page.getByRole("list", { name: "Points de Léa" }).getByRole("listitem");
  await expect(row).toContainText(gift.reason);
  await expect(row).toContainText(`+${gift.points}`);
  await expect(row).toContainText("Toi");
  await row.getByRole("button", { name: `Annuler ${gift.reason}, +${gift.points}` }).click();
  await expect(row).toHaveCount(0);

  await page.getByRole("link", { name: "Retour à Léa" }).click();
  await expect(total(page)).toHaveText("0 pt");
});

test("the sheet asks how many points, with the number keyboard, then why", async ({ page }) => {
  const sheet = await openSheet(page);
  await expect(sheet.getByRole("textbox")).toHaveCount(2);
  await expect(points(sheet)).toHaveAttribute("inputmode", "numeric");
  await expect(points(sheet)).toHaveValue("");
  await expect(reason(sheet)).toHaveValue("");
  await expect(sheet.getByRole("alert")).toHaveCount(0);
  for (const target of [points(sheet), reason(sheet), send(sheet)]) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // Under 16 px, iOS zooms in on a field when it gets the focus.
    const size = await target.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
  }
});

for (const typed of ["", "0", "-5", "2,5", String(MAX_POINTS_PER_GIFT + 1), "dix"]) {
  test(`"${typed}" is refused as a number of points`, async ({ page }) => {
    const sheet = await openSheet(page);
    await points(sheet).fill(typed);
    await reason(sheet).fill(GIFT.reason);
    await send(sheet).click();

    await expect(sheet.getByRole("alert")).toHaveText(
      `Écris un nombre entier, de 1 à ${MAX_POINTS_PER_GIFT}.`,
    );
    await expect(points(sheet)).toBeFocused();
    await expect(points(sheet)).toHaveAccessibleDescription(/nombre entier/);
    expect(fake.points.sent).toEqual([]);

    // Corrected: the message goes away, and the points are given.
    await points(sheet).fill("1");
    await expect(sheet.getByRole("alert")).toHaveCount(0);
    await send(sheet).click();
    await expect(sheet).toBeHidden();
    await expect(total(page)).toHaveText("1 pt");
  });
}

for (const [what, typed] of [
  ["no", "   "],
  ["too long a", "a".repeat(REASON_MAX_LENGTH + 1)],
]) {
  test(`${what} reason is refused`, async ({ page }) => {
    const sheet = await openSheet(page);
    await points(sheet).fill(String(GIFT.points));
    await reason(sheet).fill(typed);
    await send(sheet).click();

    await expect(sheet.getByRole("alert")).toHaveText(
      `Écris le motif, en ${REASON_MAX_LENGTH} caractères au plus.`,
    );
    await expect(reason(sheet)).toBeFocused();
    await expect(total(page)).toHaveText("0 pt");
    expect(fake.points.sent).toEqual([]);
  });
}

test("the fields are empty again for the next gift", async ({ page }) => {
  const sheet = await openSheet(page);
  await points(sheet).fill("3");
  await reason(sheet).fill("Une idée abandonnée");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  for (const attempt of ["after closing it", "after a gift"]) {
    await openSheet(page);
    await expect(points(sheet), attempt).toHaveValue("");
    await expect(reason(sheet), attempt).toHaveValue("");
    await points(sheet).fill("1");
    await reason(sheet).fill(GIFT.reason);
    await send(sheet).click();
    await expect(sheet).toBeHidden();
  }
});

test("giving points fills the gauge towards the next stage", async ({ page }) => {
  await expect(gauge(page)).toHaveAttribute("aria-valuenow", "0");

  await give(page);

  await expect(total(page)).toHaveText(`${GIFT.points} pts`);
  const expected = Math.round((GIFT.points / (baby.threshold - egg.threshold)) * 100);
  await expect(gauge(page)).toHaveAttribute("aria-valuenow", String(expected));
  await expect(
    page.getByText(`Encore ${pointsText(baby.threshold - GIFT.points)} avant ${baby.label}`),
  ).toBeVisible();
});

test("crossing a stage threshold changes the creature's stage", async ({ page }) => {
  await expect(page.getByRole("img", { name: /stade œuf/ })).toBeVisible();

  let given = 0;
  while (given < baby.threshold) {
    const gift = { ...GIFT, points: Math.min(MAX_POINTS_PER_GIFT, baby.threshold - given) };
    await give(page, gift);
    given += gift.points;
    await expect(total(page)).toHaveText(`${given} pts`);
  }

  // The baby shows once its hatching has been celebrated.
  await page.getByRole("dialog", { name: "Ton œuf a éclos !" }).click();
  await expect(page.getByRole("img", { name: /stade bébé,/ })).toBeVisible();
  await expect(gauge(page)).toHaveAttribute(
    "aria-valuenow",
    String(Math.round(((given - baby.threshold) / (small.threshold - baby.threshold)) * 100)),
  );
});

test("each gift is saved in the database, and the total comes back after a reload", async ({
  page,
}) => {
  await give(page, { points: 3, reason: "  A mis   la table " });
  await expect(total(page)).toHaveText("3 pts");
  await give(page, { points: 4, reason: "Coup de cœur 💛" });
  await expect(total(page)).toHaveText("7 pts");
  // Only the child, the points and the reason: the database fills in the parent and the time.
  expect(fake.points.sent).toEqual([
    { child_id: LEA.id, points: 3, reason: "A mis la table" },
    { child_id: LEA.id, points: 4, reason: "Coup de cœur 💛" },
  ]);

  await page.reload();

  await expect(total(page)).toHaveText("7 pts");
  expect(await page.evaluate(() => Object.keys(localStorage))).not.toContainEqual(
    expect.stringMatching(/^eclo\.pointEvents/),
  );
});

test("points that cannot be saved are not counted, and what was typed stays to try again", async ({
  page,
}) => {
  let failing = true;
  await page.route("**/rest/v1/point_events*", (route) =>
    failing ? route.fulfill({ status: 500, json: { message: "boom" } }) : route.fallback(),
  );
  await give(page);
  const sheet = page.getByRole("dialog", { name: "Donner des points" });

  await expect(sheet.getByRole("alert")).toHaveText(/les points ne sont pas enregistrés/);
  await expect(points(sheet)).toHaveValue(String(GIFT.points));
  await expect(reason(sheet)).toHaveValue(GIFT.reason);
  await expect(total(page)).toHaveText("0 pt");

  failing = false;
  await send(sheet).click();
  await expect(sheet).toBeHidden();
  await expect(total(page)).toHaveText(`${GIFT.points} pts`);
});

test("tapping outside the sheet closes it without giving points", async ({ page }) => {
  const sheet = await openSheet(page);
  await page.mouse.click(20, 20);
  await expect(sheet).toBeHidden();
  await expect(total(page)).toHaveText("0 pt");
});

test("a quick double tap gives the points once", async ({ page }) => {
  const sheet = await openSheet(page);
  await points(sheet).fill(String(GIFT.points));
  await reason(sheet).fill(GIFT.reason);
  await send(sheet).dblclick();
  await expect(sheet).toBeHidden();
  await expect(total(page)).toHaveText(`${GIFT.points} pts`);
  expect(fake.points.sent).toHaveLength(1);
});

test("the sheet stays open while points are being saved, to tell if they were not", async ({
  page,
}) => {
  // The save answers late, with an error.
  await page.route("**/rest/v1/point_events*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.fulfill({ status: 500, json: { message: "boom" } });
  });
  await give(page);
  const sheet = page.getByRole("dialog", { name: "Donner des points" });
  await expect(sheet.getByRole("button")).toBeDisabled();
  await page.mouse.click(20, 20);
  await page.keyboard.press("Escape");

  await expect(sheet.getByRole("alert")).toHaveText(/les points ne sont pas enregistrés/);
  await expect(sheet).toBeVisible();
  await expect(total(page)).toHaveText("0 pt");
});

test("one point left is written in the singular", async ({ page }) => {
  for (let given = 0; given < baby.threshold - 1;) {
    const gift = { ...GIFT, points: Math.min(MAX_POINTS_PER_GIFT, baby.threshold - 1 - given) };
    await give(page, gift);
    given += gift.points;
    await expect(total(page)).toHaveText(shortPointsText(given));
  }
  await expect(page.getByText(`Encore 1 point avant ${baby.label}`)).toBeVisible();
});

// No test browser has the iPhone's keyboard: play its effect on the visual viewport. 390 px is a
// tall keyboard (emoji) over a short screen (a Safari tab).
for (const keyboard of [330, 390]) {
  test(`the fields, messages and button stay above a keyboard of ${keyboard} px`, async ({
    page,
  }) => {
    const openKeyboard = (height: number) =>
      page.evaluate((hidden) => {
        const viewport = window.visualViewport!;
        const visible = window.innerHeight - hidden;
        Object.defineProperty(viewport, "height", { value: visible, configurable: true });
        viewport.dispatchEvent(new Event("resize"));
        return visible;
      }, height);
    const sheet = await openSheet(page);
    await sheet.evaluate((element) =>
      Promise.all(element.getAnimations().map((animation) => animation.finished)),
    );
    const bottomOf = async (target: Locator) => {
      const box = (await target.boundingBox())!;
      return box.y + box.height;
    };
    const atRest = await sheet.boundingBox();
    const visible = await openKeyboard(keyboard);
    const expectAllVisible = async (targets: Locator[]) => {
      for (const target of targets) {
        const box = (await target.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(visible);
      }
    };
    const controls = [points(sheet), reason(sheet), send(sheet)];

    await expectAllVisible(controls);
    for (const control of controls) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await send(sheet).click();
    const messages = sheet.getByRole("alert");
    await expect(messages).toHaveCount(2);
    await expect(async () =>
      expectAllVisible([...controls, messages.nth(0), messages.nth(1)]),
    ).toPass({ timeout: 3000 });

    await points(sheet).fill("1");
    await reason(sheet).fill(GIFT.reason);
    await expect(messages).toHaveCount(0);
    await openKeyboard(0);
    expect(await bottomOf(sheet)).toBeCloseTo(atRest!.y + atRest!.height, 0);
    expect((await sheet.boundingBox())!.height).toBeCloseTo(atRest!.height, 0);
  });
}
