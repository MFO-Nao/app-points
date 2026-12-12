import { expect, test } from "@playwright/test";
import { CATEGORIES, EGG_CRACK_RATIO, STAGES } from "../src/config/game";
import { isAboutToHatch } from "../src/domain/progress";
import { openChild, signIn } from "./support/auth";
import type { FakeChild } from "./support/children";

const category = CATEGORIES[0];
const [, baby] = STAGES;
// First total at which the egg shows its crack, as the app computes it from game.ts.
const crackAt = Array.from({ length: baby.threshold }, (_, total) => total).find((total) =>
  isAboutToHatch(total, STAGES, EGG_CRACK_RATIO),
)!;

const children: FakeChild[] = [
  { id: "00000000-0000-4000-8000-0000000000c1", first_name: "Noé", color: "sun" },
  { id: "00000000-0000-4000-8000-0000000000c2", first_name: "Mia", color: "lavender" },
];
const totals = [crackAt - 1, crackAt];

test("the egg cracks once hatching is near, on the home page and on the child's screen", async ({
  page,
}) => {
  await signIn(page, {
    children,
    points: children.map((child, index) => ({
      child_id: child.id,
      category_id: category.id,
      points: totals[index],
    })),
  });
  const list = page.getByRole("list", { name: "Enfants" });
  const noe = list.getByRole("link", { name: /^Noé,/ });
  const mia = list.getByRole("link", { name: /^Mia,/ });

  await expect(noe.getByRole("img", { name: "Créature soleil, stade œuf" })).toBeVisible();
  await expect(noe.locator('[data-part="egg-crack"]')).toHaveCount(0);
  await expect(
    mia.getByRole("img", {
      name: "Créature lavande, stade œuf, œuf à écailles, œuf qui va bientôt éclore",
    }),
  ).toBeVisible();
  await expect(mia.locator('[data-part="egg-crack"]')).toHaveCount(1);

  await openChild(page, "Mia");
  const creature = page.getByRole("button", { name: /œuf qui va bientôt éclore/ });
  await expect(creature.locator('[data-part="egg-crack"]')).toHaveCount(1);
  // Still an egg: it wobbles when touched.
  await creature.click();
  await expect(creature.locator('[data-reaction="wobble"]')).toHaveCount(1);
});
