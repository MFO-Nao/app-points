import { expect, test, type Page } from "@playwright/test";
import { CATEGORIES, STAGES } from "../src/config/game";
import { signInToChild } from "./support/auth";

async function give(page: Page, label: string) {
  await page.getByRole("button", { name: "Donner des points" }).click();
  const sheet = page.getByRole("dialog", { name: "Donner des points" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: new RegExp(`^${label}`) }).click();
  await expect(sheet).toBeHidden();
}

const gauge = (page: Page) => page.getByRole("progressbar");
const total = (page: Page) => page.getByTestId("total");

test.beforeEach(async ({ page }) => {
  await signInToChild(page);
});

test("the sheet offers the 3 categories of the game config", async ({ page }) => {
  await page.getByRole("button", { name: "Donner des points" }).click();
  const sheet = page.getByRole("dialog", { name: "Donner des points" });
  await expect(sheet.getByRole("button")).toHaveCount(CATEGORIES.length);
  for (const category of CATEGORIES) {
    await expect(
      sheet.getByRole("button", { name: `${category.label} +${category.points}` }),
    ).toBeVisible();
  }
});

test("giving points fills the gauge towards the next stage", async ({ page }) => {
  const [egg, baby] = STAGES;
  const points = CATEGORIES[0].points;
  await expect(total(page)).toHaveText("0 pts");
  await expect(gauge(page)).toHaveAttribute("aria-valuenow", "0");

  await give(page, CATEGORIES[0].label);

  await expect(total(page)).toHaveText(`${points} pts`);
  const expected = Math.round((points / (baby.threshold - egg.threshold)) * 100);
  await expect(gauge(page)).toHaveAttribute("aria-valuenow", String(expected));
  await expect(
    page.getByText(`Encore ${baby.threshold - points} points avant ${baby.label}`),
  ).toBeVisible();
});

test("crossing a stage threshold changes the creature's stage", async ({ page }) => {
  const baby = STAGES[1];
  await expect(page.getByRole("img", { name: /stade œuf$/ })).toBeVisible();

  let given = 0;
  for (let i = 0; given < baby.threshold; i++) {
    const category = CATEGORIES[i % CATEGORIES.length];
    await give(page, category.label);
    given += category.points;
  }

  await expect(page.getByRole("img", { name: /stade bébé$/ })).toBeVisible();
  await expect(gauge(page)).toHaveAttribute(
    "aria-valuenow",
    String(Math.round(((given - baby.threshold) / (STAGES[2].threshold - baby.threshold)) * 100)),
  );
});

test("points are kept in the phone's local storage", async ({ page }) => {
  await give(page, CATEGORIES[1].label);
  await give(page, CATEGORIES[2].label);
  const expected = CATEGORIES[1].points + CATEGORIES[2].points;
  await expect(total(page)).toHaveText(`${expected} pts`);

  await page.reload();

  await expect(total(page)).toHaveText(`${expected} pts`);
  const stored = await page.evaluate(() => localStorage.getItem("eclo.pointEvents.v2"));
  expect(JSON.parse(stored ?? "[]")).toHaveLength(2);
});

test("tapping outside the sheet closes it without giving points", async ({ page }) => {
  await page.getByRole("button", { name: "Donner des points" }).click();
  const sheet = page.getByRole("dialog", { name: "Donner des points" });
  await expect(sheet).toBeVisible();
  await page.mouse.click(20, 20);
  await expect(sheet).toBeHidden();
  await expect(total(page)).toHaveText("0 pts");
});

test("a quick double tap on a category gives the points once", async ({ page }) => {
  await page.getByRole("button", { name: "Donner des points" }).click();
  const sheet = page.getByRole("dialog", { name: "Donner des points" });
  await sheet.getByRole("button", { name: new RegExp(`^${CATEGORIES[0].label}`) }).dblclick();
  await expect(sheet).toBeHidden();
  await expect(total(page)).toHaveText(`${CATEGORIES[0].points} pts`);
});
