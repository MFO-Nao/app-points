import { expect, test } from "@playwright/test";
import { giftGauge } from "../src/domain/giftGauge";
import { ACCESSORIES, STAGES } from "../src/config/game";
import { signIn } from "./support/auth";
import { cardName, type FakeChild } from "./support/children";

const [egg, baby, small] = STAGES;
const adult = STAGES[STAGES.length - 1];
const [bow] = ACCESSORIES;

const children: FakeChild[] = [
  { id: "00000000-0000-4000-8000-0000000000a1", first_name: "Ana", color: "coral" },
  {
    id: "00000000-0000-4000-8000-0000000000a2",
    first_name: "Ben",
    color: "sky",
    accessories: [bow.id],
  },
  { id: "00000000-0000-4000-8000-0000000000a3", first_name: "Cléo", color: "mint" },
];
// Ana is still an egg, Ben is halfway to the next stage, Cléo is fully grown.
const halfway = Math.max(bow.threshold, baby.threshold + (small.threshold - baby.threshold) / 2);
const totals = [egg.threshold, halfway, adult.threshold];

test("each card shows the creature in its outfit, the stage, the gauge and what is left", async ({
  page,
}) => {
  await signIn(page, {
    children,
    points: children.map((child, index) => ({
      child_id: child.id,
      points: totals[index],
    })),
  });
  const list = page.getByRole("list", { name: "Enfants" });
  await expect(list.getByRole("listitem")).toHaveCount(3);

  for (const [index, child] of children.entries()) {
    const card = list.getByRole("link", { name: new RegExp(`^${child.first_name},`) });
    await expect(card).toHaveAccessibleName(cardName(child.first_name, totals[index]));
    await expect(card.getByRole("img", { name: /^Créature / })).toBeVisible();
    await expect(card.getByRole("progressbar", { includeHidden: true })).toHaveCount(1);
    const box = await card.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }

  const ana = list.getByRole("link", { name: /^Ana,/ });
  await expect(ana.getByTestId("remaining")).toHaveText(
    `Encore ${baby.threshold - egg.threshold} pts avant ${baby.label}`,
  );
  await expect(ana.getByRole("progressbar", { includeHidden: true })).toHaveAttribute(
    "aria-valuenow",
    "0",
  );

  const ben = list.getByRole("link", { name: /^Ben,/ });
  await expect(ben.getByText(`${baby.label} · ${halfway} pts`)).toBeVisible();
  await expect(ben.getByTestId("remaining")).toHaveText(
    `Encore ${small.threshold - halfway} pts avant ${small.label}`,
  );
  const expectedRatio = (halfway - baby.threshold) / (small.threshold - baby.threshold);
  await expect(ben.getByRole("progressbar", { includeHidden: true })).toHaveAttribute(
    "aria-valuenow",
    String(Math.round(expectedRatio * 100)),
  );
  // The bow Ben chose is worn on the home page too.
  await expect(
    ben.getByRole("img", { name: new RegExp(`avec ${bow.label.toLowerCase()}$`) }),
  ).toBeVisible();

  const cleo = list.getByRole("link", { name: /^Cléo,/ });
  await expect(cleo.getByTestId("remaining")).toHaveText("Forme finale");
  // A grown creature's gauge leads to its last gift (US-42), instead of staying full.
  await expect(cleo.getByRole("progressbar", { includeHidden: true })).toHaveAttribute(
    "aria-valuenow",
    String(Math.round(giftGauge(adult.threshold, STAGES, ACCESSORIES).ratio * 100)),
  );

  await ben.click();
  await expect(page).toHaveURL(new RegExp(`/enfants/${children[1].id}$`));
});
