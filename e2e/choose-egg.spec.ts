import { expect, test, type Page } from "@playwright/test";
import { CATEGORIES, PALETTES, SPECIES, STAGES } from "../src/config/game";
import { openChild, signIn } from "./support/auth";
import { creatureName } from "./support/creature";

const [egg, baby, small] = STAGES;
const category = CATEGORIES[0];

/** Everything written or read aloud on the page: texts, then names given to images and buttons. */
async function told(page: Page) {
  return page.locator("body").evaluate((body) => {
    const labels = [...body.querySelectorAll("[aria-label], [alt], [title]")].map((element) =>
      ["aria-label", "alt", "title"].map((name) => element.getAttribute(name)).join(" "),
    );
    return [(body as HTMLElement).innerText, ...labels].join("\n").toLowerCase();
  });
}

async function expectNoSpoiler(page: Page) {
  const text = await told(page);
  for (const { label } of SPECIES) expect(text).not.toContain(label.toLowerCase());
}

async function give(page: Page) {
  await page.getByRole("button", { name: "Donner des points" }).click();
  await page
    .getByRole("dialog", { name: "Donner des points" })
    .getByRole("button", { name: new RegExp(`^${category.label}`) })
    .click();
}

/** Reads the stages the child's creature has been drawn at since now, however briefly. */
async function stagesShown(page: Page) {
  const creature = page.getByRole("button", { name: /^Créature / }).locator("svg");
  await creature.evaluate((svg) => {
    const shown = [svg.getAttribute("data-stage")];
    Object.assign(window, { shown });
    new MutationObserver(() => shown.push(svg.getAttribute("data-stage"))).observe(svg, {
      attributeFilter: ["data-stage"],
    });
  });
  return () => page.evaluate(() => (window as unknown as { shown: string[] }).shown);
}

for (const [index, species] of SPECIES.entries()) {
  // A different color each time.
  const color = PALETTES[index + 1];

  test(`a child picks the egg "${species.eggLabel}", and discovers who hides in it`, async ({
    page,
  }) => {
    const fake = await signIn(page, { children: [] });
    const image = (stage: (typeof STAGES)[number]) =>
      page.getByRole("img", { name: creatureName(species, color, stage), exact: true });

    await page.getByRole("link", { name: "Ajouter un enfant" }).click();
    await page.getByLabel("Prénom").fill("Zoé");
    await page.getByRole("radio", { name: species.eggLabel, exact: true }).click();
    await page.getByRole("radio", { name: color.label, exact: true }).click();
    await expectNoSpoiler(page);
    await page.getByRole("button", { name: "Créer l'œuf" }).click();

    // Their egg is on the home page, then on their screen: still a surprise.
    const card = page.getByRole("link", { name: /^Zoé,/ });
    await expect(card.locator(`svg[data-species="${species.id}"]`)).toBeVisible();
    await expect(card.getByRole("img", { name: creatureName(species, color, egg) })).toBeVisible();
    await expectNoSpoiler(page);
    const [zoe] = fake.children.list;
    expect(zoe).toMatchObject({ species: species.id, color: color.id });
    // All the points but the last ones before hatching, given earlier.
    const missing = baby.threshold - category.points;
    if (missing > 0) {
      fake.points.add({ child_id: zoe.id, category_id: category.id, points: missing });
      await page.reload();
    }
    await openChild(page, "Zoé");
    await expect(page.getByTestId("total")).toHaveText(`${missing} pts`);
    await expectNoSpoiler(page);

    // It hatches: the right egg splits open, the right baby comes out, and it is announced. Behind
    // the celebration, the egg stays until the end, or the baby would show before it comes out.
    const behind = await stagesShown(page);
    await give(page);
    const dialog = page.getByRole("dialog", { name: "Ton œuf a éclos !" });
    await expect(
      dialog.getByRole("img", { name: new RegExp(`^Éclosion .*, ${species.eggLabel}$`, "i") }),
    ).toBeVisible();
    const announcement = dialog.getByTestId("celebration-species");
    await expect(announcement).toHaveText(species.reveal);
    // Read aloud only once it shows.
    await expect(announcement).not.toHaveAttribute("aria-hidden", "true");
    expect(await behind()).toEqual([egg.id]);
    await dialog.click();
    await expect(dialog).toBeHidden();
    expect(await behind()).toEqual([egg.id, baby.id]);
    await expect(image(baby)).toBeVisible();

    // It grows up as the same species, here and on the home page.
    const next = small.threshold - baby.threshold;
    fake.realtime.insert(
      fake.points.add({ child_id: zoe.id, category_id: category.id, points: next }),
    );
    const grown = page.getByRole("dialog", { name: "Ta créature a grandi !" });
    await expect(
      grown.getByRole("img", { name: new RegExp(`, ${species.label}$`, "i") }),
    ).toBeVisible();
    await page.goto("/");
    await expect(image(small)).toBeVisible();
  });
}

test("points that lead past the baby stage still show the hatching first", async ({ page }) => {
  const fake = await signIn(page);
  await openChild(page);
  await expect.poll(() => fake.realtime.joined()).toBeGreaterThan(0);
  const behind = await stagesShown(page);
  const [lea] = fake.children.list;
  // Given on the other phone, all at once.
  fake.realtime.insert(
    fake.points.add({ child_id: lea.id, category_id: category.id, points: small.threshold }),
  );
  const dialog = page.getByRole("dialog", { name: "Ton œuf a éclos !" });
  const reveal = SPECIES.find(({ id }) => id === lea.species)!.reveal;
  await expect(dialog.getByTestId("celebration-species")).toHaveText(reveal);
  expect(await behind()).toEqual([egg.id]);
  await dialog.click();
  const grown = page.getByRole("dialog", { name: "Ta créature a grandi !" });
  await expect(grown.getByTestId("celebration-stage")).toHaveText(small.label);
  await grown.click();
  await expect(grown).toBeHidden();
  expect(await behind()).toEqual([egg.id, small.id]);
});

test("the other phone shows the same species when the app comes back", async ({ page }) => {
  const fake = await signIn(page);
  const fawn = SPECIES.find(({ id }) => id === "fawn")!;
  fake.children.list.push({
    id: "00000000-0000-4000-8000-0000000000c2",
    first_name: "Tom",
    color: PALETTES[0].id,
    species: fawn.id,
    accessories: [],
  });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(
    page
      .getByRole("link", { name: /^Tom,/ })
      .getByRole("img", { name: creatureName(fawn, PALETTES[0], egg) }),
  ).toBeVisible();
});

test("no screen lets a child change their egg", async ({ page }) => {
  await signIn(page);
  await openChild(page);
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.goto("/reglages");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("radio", { name: new RegExp(SPECIES[0].eggLabel) })).toHaveCount(0);
});
