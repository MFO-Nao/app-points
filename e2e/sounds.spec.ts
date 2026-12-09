import { expect, test, type Page } from "@playwright/test";
import { ACCESSORIES, CATEGORIES, STAGES } from "../src/config/game";
import { SOUNDS, type SoundName } from "../src/features/sound/sounds";
import { fakeAudio } from "./support/audio";
import { openChild, signIn, signInToChild } from "./support/auth";
import { LEA } from "./support/children";

const category = CATEGORIES[0];
const [bow] = ACCESSORIES;
const baby = STAGES[1];

/** The starting frequencies of these sounds, played one after the other. */
const notes = (...names: SoundName[]) =>
  names.flatMap((name) => SOUNDS[name].map((note) => note.frequency));

const startingWith = (points: number) => ({
  points: [{ child_id: LEA.id, category_id: category.id, points }],
});

async function give(page: Page) {
  await page.getByRole("button", { name: "Donner des points" }).click();
  await page
    .getByRole("dialog", { name: "Donner des points" })
    .getByRole("button", { name: new RegExp(`^${category.label}`) })
    .click();
}

const creature = (page: Page) => page.getByRole("button", { name: /^Créature / });

test("touching the creature plays a pop", async ({ page }) => {
  const audio = await fakeAudio(page);
  await signInToChild(page, startingWith(baby.threshold));
  await creature(page).click();
  await expect.poll(audio.played).toEqual(notes("tap"));
});

test("a new stage plays the fanfare, a new accessory the chime", async ({ page }) => {
  const audio = await fakeAudio(page);
  await signInToChild(page, startingWith(baby.threshold - category.points));
  await give(page);
  await expect(page.getByRole("dialog", { name: "Ton œuf a éclos !" })).toBeVisible();
  // The fanfare plays after the points are saved, out of the touch: the audio was started
  // during a touch Safari accepts, before that.
  const starts = await audio.resumedDuring();
  expect(["click", "touchend"]).toContain(starts[0]);
  await expect.poll(audio.played).toEqual(notes("evolution"));
  await page.getByRole("dialog", { name: "Ton œuf a éclos !" }).click();

  const before = (await audio.played()).length;
  // From the baby stage to the first accessory.
  for (let total = baby.threshold; total < bow.threshold; total += category.points)
    await give(page);
  await expect(page.getByRole("dialog", { name: "Nouvel accessoire !" })).toBeVisible();
  await expect.poll(async () => (await audio.played()).slice(before)).toEqual(notes("accessory"));
});

test("sounds turned off in the settings stay off, even after a reload", async ({ page }) => {
  const audio = await fakeAudio(page);
  await signIn(page, startingWith(baby.threshold));
  await page.getByRole("link", { name: "Réglages" }).click();
  const sounds = page.getByRole("switch", { name: /^Sons/ });
  await expect(sounds).toHaveAttribute("aria-checked", "true");
  await sounds.click();
  await expect(sounds).toHaveAttribute("aria-checked", "false");

  await page.reload();
  await expect(page.getByRole("switch", { name: /^Sons/ })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await page.getByRole("link", { name: "Retour à l'accueil" }).click();
  await openChild(page);
  await creature(page).click();
  await expect(page.getByRole("button", { name: "Donner des points" })).toBeVisible();
  expect(await audio.played()).toEqual([]);
});
