import { expect, test, type Page } from "@playwright/test";
import {
  DEFAULT_POINTS_PER_GIFT,
  DEFAULT_ROUTINE_END_MINUTES,
  DEFAULT_ROUTINE_START_MINUTES,
  MAX_ROUTINE_TASKS,
  MAX_ROUTINES,
  ROUTINE_ICONS,
} from "../src/config/game";
import { routineSummary } from "../src/domain/routine";
import { listening, signInToChild } from "./support/auth";
import { openPrepare } from "./support/prepare";
import { LEA } from "./support/children";
import { ROUTINE } from "./support/routines";

/** Days as bits, Monday first. */
const WEEK_END = (1 << 5) | (1 << 6);

async function openRoutines(page: Page) {
  await (await openPrepare(page)).getByRole("button", { name: "Routines", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: `Routines de ${LEA.first_name}` });
  await expect(sheet).toBeVisible();
  return sheet;
}

const form = (page: Page, name: "Nouvelle routine" | "Modifier la routine") =>
  page.getByRole("dialog", { name });

test("a parent prepares a routine with its picture, tasks, days, hours and points", async ({
  page,
}) => {
  const fake = await signInToChild(page);
  const sheet = await openRoutines(page);
  await expect(sheet.getByText("Pas encore de routine.")).toBeVisible();

  await sheet.getByRole("button", { name: "Nouvelle routine" }).click();
  const create = form(page, "Nouvelle routine");
  await expect(create).toBeVisible();
  // What a new routine starts with: the first picture, every day, the default hours and points.
  await expect(create.getByRole("radio", { name: ROUTINE_ICONS[0].label })).toBeChecked();
  for (const { label } of ROUTINE_ICONS) {
    await expect(create.getByRole("radio", { name: label })).toBeAttached();
  }
  for (const day of ["lundi", "mercredi", "dimanche"]) {
    await expect(create.getByRole("checkbox", { name: day })).toBeChecked();
  }
  await expect(create.getByLabel("De", { exact: true })).toHaveValue(
    String(DEFAULT_ROUTINE_START_MINUTES),
  );
  await expect(create.getByLabel("à", { exact: true })).toHaveValue(
    String(DEFAULT_ROUTINE_END_MINUTES),
  );
  await expect(create.getByLabel("Points", { exact: true })).toHaveValue(
    String(DEFAULT_POINTS_PER_GIFT),
  );

  // Nothing typed: each field says what it needs, and nothing is sent.
  await create.getByRole("button", { name: "Enregistrer" }).click();
  await expect(create.getByText("Écris le nom de la routine")).toBeVisible();
  await expect(create.getByText("Écris le geste")).toBeVisible();
  await expect(create.getByLabel("Nom", { exact: true })).toBeFocused();
  expect(fake.routines.sent).toEqual([]);

  await create.getByLabel("Nom", { exact: true }).fill("  Routine   du soir ");
  await create.getByRole("radio", { name: "Brosse à dents" }).check({ force: true });
  await create.getByRole("textbox", { name: "Geste 1", exact: true }).fill("Se laver les dents");
  await create.getByRole("button", { name: "+ Ajouter un geste" }).click();
  await create.getByRole("textbox", { name: "Geste 2", exact: true }).fill("Ranger");
  await create.getByRole("button", { name: "+ Ajouter un geste" }).click();
  await create.getByRole("textbox", { name: "Geste 3", exact: true }).fill("Mettre son pyjama");
  await create.getByRole("button", { name: "Retirer le geste 2" }).click();
  await expect(create.getByRole("textbox", { name: "Geste 2", exact: true })).toHaveValue(
    "Mettre son pyjama",
  );
  // Only the week-end, from the start of the evening.
  for (const day of ["lundi", "mardi", "mercredi", "jeudi", "vendredi"]) {
    await create.getByRole("checkbox", { name: day }).uncheck({ force: true });
  }
  await create.getByRole("checkbox", { name: "samedi" }).uncheck({ force: true });
  await create.getByRole("checkbox", { name: "dimanche" }).uncheck({ force: true });
  await create.getByRole("button", { name: "Enregistrer" }).click();
  await expect(create.getByText("Choisis au moins un jour.")).toBeVisible();
  await expect(create.getByRole("checkbox", { name: "lundi" })).toBeFocused();
  expect(fake.routines.sent).toEqual([]);
  await create.getByRole("checkbox", { name: "samedi" }).check({ force: true });
  await create.getByRole("checkbox", { name: "dimanche" }).check({ force: true });
  await create.getByLabel("De", { exact: true }).selectOption({ label: "18 h 30" });
  await create.getByLabel("à", { exact: true }).selectOption({ label: "18 h" });
  await create.getByRole("button", { name: "Enregistrer" }).click();
  await expect(create.getByText("La routine finit après son début")).toBeVisible();
  await create.getByLabel("à", { exact: true }).selectOption({ label: "20 h 15" });
  await create.getByLabel("Points", { exact: true }).fill("15");
  await create.getByRole("button", { name: "Enregistrer" }).click();

  await expect(sheet).toBeVisible();
  expect(fake.routines.sent).toEqual([
    {
      child_id: LEA.id,
      name: "Routine du soir",
      icon: "toothbrush",
      tasks: ["Se laver les dents", "Mettre son pyjama"],
      points: 15,
      days: WEEK_END,
      starts_minutes: 1110,
      ends_minutes: 1215,
    },
  ]);
  const item = sheet.getByRole("listitem");
  await expect(item).toHaveCount(1);
  await expect(item).toContainText("Routine du soir");
  await expect(item).toContainText(
    routineSummary({
      days: WEEK_END,
      startsMinutes: 1110,
      endsMinutes: 1215,
      tasks: ["a", "b"],
      points: 15,
    }),
  );
  // The picture is decorative: the name says what the routine is.
  await expect(item.locator('svg[data-icon="toothbrush"]')).toHaveAttribute("aria-hidden", "true");
});

test("a parent changes a routine, then deletes it after confirming", async ({ page }) => {
  const fake = await signInToChild(page, { routines: [{ child_id: LEA.id }] });
  const [routine] = fake.routines.list;
  const sheet = await openRoutines(page);
  await expect(sheet.getByRole("listitem")).toContainText(ROUTINE.name);
  await expect(sheet.getByRole("listitem")).toContainText(
    routineSummary({
      days: ROUTINE.days,
      startsMinutes: ROUTINE.starts_minutes,
      endsMinutes: ROUTINE.ends_minutes,
      tasks: ROUTINE.tasks,
      points: ROUTINE.points,
    }),
  );

  // Touching the routine opens it.
  await sheet.getByRole("button", { name: new RegExp(`^${ROUTINE.name}`) }).click();
  const edit = form(page, "Modifier la routine");
  // The form shows the routine as it is.
  await expect(edit.getByLabel("Nom", { exact: true })).toHaveValue(ROUTINE.name);
  await expect(edit.getByRole("textbox", { name: "Geste 1", exact: true })).toHaveValue(
    ROUTINE.tasks[0],
  );
  await expect(edit.getByRole("textbox", { name: "Geste 2", exact: true })).toHaveValue(
    ROUTINE.tasks[1],
  );
  await edit.getByLabel("Nom", { exact: true }).fill("Le soir");
  await edit.getByRole("textbox", { name: "Geste 2", exact: true }).fill("Lire une histoire");
  await edit.getByRole("button", { name: "Enregistrer" }).click();

  await expect(sheet.getByRole("listitem")).toContainText("Le soir");
  expect(fake.routines.updated).toEqual([
    {
      id: routine.id,
      body: {
        ...ROUTINE,
        name: "Le soir",
        tasks: [ROUTINE.tasks[0], "Lire une histoire"],
      },
    },
  ]);

  await sheet.getByRole("button", { name: "Supprimer Le soir" }).click();
  await expect(page.getByText("Supprimer « Le soir » ?")).toBeVisible();
  await expect(
    page.getByText(`Les points déjà gagnés avec cette routine restent à ${LEA.first_name}.`),
  ).toBeVisible();
  // « Annuler » keeps it.
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(sheet.getByRole("listitem")).toHaveCount(1);
  expect(fake.routines.deleted).toEqual([]);

  await sheet.getByRole("button", { name: "Supprimer Le soir" }).click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await expect(sheet.getByText("Pas encore de routine.")).toBeVisible();
  expect(fake.routines.deleted).toEqual([routine.id]);
});

test("a child has a few routines at most, and a routine has a few tasks", async ({ page }) => {
  await signInToChild(page, {
    routines: Array.from({ length: MAX_ROUTINES }, (_, i) => ({
      child_id: LEA.id,
      name: `Routine ${i + 1}`,
    })),
  });
  const sheet = await openRoutines(page);
  await expect(sheet.getByRole("listitem")).toHaveCount(MAX_ROUTINES);
  const add = sheet.getByRole("button", { name: "Nouvelle routine" });
  await expect(add).toHaveAttribute("aria-disabled", "true");
  await expect(sheet.getByText(`${MAX_ROUTINES} routines : c'est le maximum.`)).toBeVisible();
  // VoiceOver can still activate it: nothing opens.
  await add.dispatchEvent("click");
  await expect(form(page, "Nouvelle routine")).toBeHidden();
  await expect(sheet).toBeVisible();

  // Deleting one makes room again.
  await sheet.getByRole("button", { name: "Supprimer Routine 1" }).click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await expect(sheet.getByRole("listitem")).toHaveCount(MAX_ROUTINES - 1);
  await sheet.getByRole("button", { name: "Nouvelle routine" }).click();
  const create = form(page, "Nouvelle routine");
  const more = create.getByRole("button", { name: "+ Ajouter un geste" });
  for (let i = 1; i < MAX_ROUTINE_TASKS; i++) await more.click();
  await expect(
    create.getByRole("textbox", { name: `Geste ${MAX_ROUTINE_TASKS}`, exact: true }),
  ).toBeVisible();
  await expect(more).toBeHidden();
});

test("a routine that could not be saved stays in the form, to try again", async ({ page }) => {
  const fake = await signInToChild(page);
  const sheet = await openRoutines(page);
  await sheet.getByRole("button", { name: "Nouvelle routine" }).click();
  const create = form(page, "Nouvelle routine");
  await create.getByLabel("Nom", { exact: true }).fill("Routine du matin");
  await create.getByRole("textbox", { name: "Geste 1", exact: true }).fill("S'habiller");

  fake.routines.offline = true;
  await create.getByRole("button", { name: "Enregistrer" }).click();
  await expect(create.getByRole("alert")).toContainText("La routine n'a pas été enregistrée.");
  await expect(create.getByLabel("Nom", { exact: true })).toHaveValue("Routine du matin");

  fake.routines.offline = false;
  await create.getByRole("button", { name: "Enregistrer" }).click();
  await expect(sheet.getByRole("listitem")).toContainText("Routine du matin");
});

test("a routine prepared, changed or deleted on the other phone shows up here", async ({
  page,
}) => {
  const fake = await signInToChild(page);
  await listening(fake);
  const sheet = await openRoutines(page);

  const row = fake.routines.add({ child_id: LEA.id, name: "Routine du matin" });
  fake.realtime.insert(row, "routines");
  await expect(sheet.getByRole("listitem")).toContainText("Routine du matin");

  row.name = "Routine du réveil";
  fake.realtime.update(row, "routines");
  await expect(sheet.getByRole("listitem")).toContainText("Routine du réveil");

  fake.routines.list = [];
  fake.realtime.remove(row.id, "routines");
  await expect(sheet.getByText("Pas encore de routine.")).toBeVisible();
});

test("the sheet opens afresh on the list each time", async ({ page }) => {
  await signInToChild(page);
  const sheet = await openRoutines(page);
  await sheet.getByRole("button", { name: "Nouvelle routine" }).click();
  await form(page, "Nouvelle routine").getByLabel("Nom", { exact: true }).fill("Brouillon");
  await page.keyboard.press("Escape");
  await expect(form(page, "Nouvelle routine")).toBeHidden();

  const again = await openRoutines(page);
  await again.getByRole("button", { name: "Nouvelle routine" }).click();
  await expect(form(page, "Nouvelle routine").getByLabel("Nom", { exact: true })).toHaveValue("");
});

test("a routine saved outside the app with too many gestures asks to remove some", async ({
  page,
}) => {
  const fake = await signInToChild(page, {
    routines: [
      {
        child_id: LEA.id,
        tasks: Array.from({ length: MAX_ROUTINE_TASKS + 1 }, (_, i) => `Geste ${i + 1}`),
      },
    ],
  });
  const sheet = await openRoutines(page);
  await sheet.getByRole("button", { name: new RegExp(`^${ROUTINE.name}`) }).click();
  const edit = form(page, "Modifier la routine");
  await expect(edit.getByText(`Retire des gestes : ${MAX_ROUTINE_TASKS} au plus.`)).toBeVisible();
  await edit.getByRole("button", { name: "Enregistrer" }).click();
  expect(fake.routines.updated).toEqual([]);
  await edit.getByRole("button", { name: "Retirer le geste 1" }).click();
  await edit.getByRole("button", { name: "Enregistrer" }).click();
  await expect(sheet.getByRole("listitem")).toHaveCount(1);
  expect(fake.routines.updated).toHaveLength(1);
});
