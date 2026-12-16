import { expect, test, type Locator, type Page } from "@playwright/test";
import { pointsText, shortPointsText } from "../src/components/ui/pointsText";
import { DEFAULT_POINTS_PER_GIFT, MAX_POINTS_PER_GIFT, STAGES } from "../src/config/game";
import { REASON_MAX_LENGTH } from "../src/domain/gift";
import { signInToChild, type FakeAuth } from "./support/auth";
import { LEA } from "./support/children";
import { give, GIFT, openSheet } from "./support/points";
import { gate } from "./support/gate";

const [egg, baby, small] = STAGES;
const gauge = (page: Page) => page.getByRole("progressbar");
const total = (page: Page) => page.getByTestId("total");
const points = (sheet: Locator) => sheet.getByLabel("Nombre de points");
const shown = (sheet: Locator) => sheet.getByTestId("gift-points");
const less = (sheet: Locator) => sheet.getByRole("button", { name: "Un point de moins" });
const more = (sheet: Locator) => sheet.getByRole("button", { name: "Un point de plus" });
const reason = (sheet: Locator) => sheet.getByLabel("Motif");
const send = (sheet: Locator) => sheet.getByRole("button", { name: "Donner" });

let fake: FakeAuth;

test.beforeEach(async ({ page }) => {
  fake = await signInToChild(page);
});

/** Waits for the sheet to be up: its content moves with it until then. */
const settled = (sheet: Locator) =>
  sheet.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );

/** Drags the handle to a number of points; `dy` lets the finger drift off the slider. */
async function slideTo(page: Page, sheet: Locator, target: number, dy = 0) {
  await settled(sheet);
  const box = (await points(sheet).boundingBox())!;
  // The middle of the handle stops half its width (22 px) before each end.
  const x = (value: number) =>
    box.x + 22 + ((value - 1) / (MAX_POINTS_PER_GIFT - 1)) * (box.width - 44);
  const y = box.y + box.height / 2;
  await page.mouse.move(x(Number(await points(sheet).inputValue())), y);
  await page.mouse.down();
  await page.mouse.move(x(target), y + dy, { steps: 10 });
}

test("a parent slides to a number, adjusts it, gives it, finds it in the history, and undoes it", async ({
  page,
}) => {
  await expect(total(page)).toHaveText("0 pt");
  const sheet = await openSheet(page);
  await expect(shown(sheet)).toHaveText(pointsText(DEFAULT_POINTS_PER_GIFT));

  // Below the first threshold, so that no celebration opens.
  const target = Math.min(MAX_POINTS_PER_GIFT, baby.threshold) - 4;
  await slideTo(page, sheet, target);
  // The number follows the finger, before it is lifted.
  await expect(shown(sheet)).toHaveText(pointsText(target));
  await page.mouse.up();
  await more(sheet).click();
  await more(sheet).click();
  await less(sheet).click();
  const gift = { points: target + 1, reason: "A aidé à ranger les courses" };
  await expect(shown(sheet)).toHaveText(pointsText(gift.points));
  await reason(sheet).fill(gift.reason);
  await send(sheet).click();

  await expect(sheet).toBeHidden();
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

test("the sheet asks how many points with a slider, then why", async ({ page }) => {
  const sheet = await openSheet(page);
  const slider = sheet.getByRole("slider", { name: "Nombre de points" });
  await expect(slider).toHaveAttribute("min", "1");
  await expect(slider).toHaveAttribute("max", String(MAX_POINTS_PER_GIFT));
  await expect(slider).toHaveValue(String(DEFAULT_POINTS_PER_GIFT));
  await expect(slider).toHaveAttribute("aria-valuetext", pointsText(DEFAULT_POINTS_PER_GIFT));
  // The reason is the only thing to type.
  await expect(sheet.getByRole("textbox")).toHaveCount(1);
  await expect(reason(sheet)).toHaveValue("");
  await expect(sheet.getByRole("alert")).toHaveCount(0);
  for (const target of [slider, less(sheet), more(sheet), reason(sheet), send(sheet)]) {
    const box = (await target.boundingBox())!;
    // While the sheet slides in, WebKit may measure 43.99997 for 44.
    expect(box.height).toBeGreaterThan(43.99);
    expect(box.width).toBeGreaterThan(43.99);
  }
  // Under 16 px, iOS zooms in on a field when it gets the focus.
  const size = await reason(sheet).evaluate((field) =>
    parseFloat(getComputedStyle(field).fontSize),
  );
  expect(size).toBeGreaterThanOrEqual(16);
});

test("the slider stops at 1 and at the maximum, one point at a time", async ({ page }) => {
  const sheet = await openSheet(page);
  await slideTo(page, sheet, -20);
  await page.mouse.up();
  await expect(shown(sheet)).toHaveText("1 point");
  // Pressed at the end, the button does nothing and keeps the focus.
  await less(sheet).focus();
  await page.keyboard.press("Enter");
  await expect(shown(sheet)).toHaveText("1 point");
  await expect(less(sheet)).toHaveAttribute("aria-disabled", "true");
  await expect(less(sheet)).toBeFocused();
  await more(sheet).click();
  await expect(shown(sheet)).toHaveText("2 points");

  await slideTo(page, sheet, MAX_POINTS_PER_GIFT + 20);
  await page.mouse.up();
  await expect(shown(sheet)).toHaveText(pointsText(MAX_POINTS_PER_GIFT));
  await expect(more(sheet)).toHaveAttribute("aria-disabled", "true");
  await points(sheet).press("ArrowLeft");
  await expect(shown(sheet)).toHaveText(pointsText(MAX_POINTS_PER_GIFT - 1));
  await expect(points(sheet)).toHaveAttribute(
    "aria-valuetext",
    pointsText(MAX_POINTS_PER_GIFT - 1),
  );
});

test("sliding neither scrolls the page nor closes the sheet, even when the finger drifts off it", async ({
  page,
}) => {
  const sheet = await openSheet(page);
  const scrolled = await page.evaluate(() => window.scrollY);
  const target = MAX_POINTS_PER_GIFT - 3;
  await slideTo(page, sheet, target, -400);
  await page.mouse.up();

  await expect(sheet).toBeVisible();
  await expect(shown(sheet)).toHaveText(pointsText(target));
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  // No test browser scrolls with a finger: this is what stops Safari from doing it.
  await expect(points(sheet)).toHaveCSS("touch-action", "none");
});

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

test("the sheet starts afresh for the next gift", async ({ page }) => {
  const sheet = await openSheet(page);
  await points(sheet).fill("3");
  await reason(sheet).fill("Une idée abandonnée");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  for (const attempt of ["after closing it", "after a gift"]) {
    await openSheet(page);
    await expect(points(sheet), attempt).toHaveValue(String(DEFAULT_POINTS_PER_GIFT));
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

test("points that cannot be saved are not counted, and the points and reason stay to try again", async ({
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
  const answer = gate();
  await page.route("**/rest/v1/point_events*", async (route) => {
    await answer.opened;
    await route.fulfill({ status: 500, json: { message: "boom" } });
  });
  await give(page);
  const sheet = page.getByRole("dialog", { name: "Donner des points" });
  for (const control of [points(sheet), less(sheet), more(sheet), sheet.getByText("Envoi…")]) {
    await expect(control).toBeDisabled();
  }
  await page.mouse.click(20, 20);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeVisible();
  answer.open();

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
  test(`the slider, reason, message and button stay above a keyboard of ${keyboard} px`, async ({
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
    await settled(sheet);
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
    const controls = [
      points(sheet),
      shown(sheet),
      less(sheet),
      more(sheet),
      reason(sheet),
      send(sheet),
    ];

    await expectAllVisible(controls);
    for (const control of [points(sheet), less(sheet), more(sheet), reason(sheet), send(sheet)]) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await send(sheet).click();
    const messages = sheet.getByRole("alert");
    await expect(messages).toHaveCount(1);
    await expect(async () => expectAllVisible([...controls, messages])).toPass({ timeout: 3000 });

    await reason(sheet).fill(GIFT.reason);
    await expect(messages).toHaveCount(0);
    await openKeyboard(0);
    expect(await bottomOf(sheet)).toBeCloseTo(atRest!.y + atRest!.height, 0);
    expect((await sheet.boundingBox())!.height).toBeCloseTo(atRest!.height, 0);
  });
}
