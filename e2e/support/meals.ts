import type { Page } from "@playwright/test";

/** Fake Supabase data API for the creatures' meals: list, feed() (US-39) and clean_poop() (US-40). */

/** A meal in the fake database; all but the child get defaults. */
export type FakeMeal = {
  id?: string;
  child_id: string;
  eaten_at?: string;
  cleaned_at?: string | null;
};

type Row = Required<FakeMeal>;

export type FakeMeals = {
  /** Every meal the fake database holds. */
  list: Row[];
  /** The children the app asked feed() for, in order, with the full time and the points it sent. */
  fed: { child: string; full_minutes: number; care_points: number }[];
  /** The meals whose poop the app asked clean_poop() to clean, in order. */
  cleaned: string[];
  /** The points the app sent with each cleaning, in order. */
  cleanPoints: number[];
  /** When the app last read the meals (performance.now()), 0 before it does. */
  lastRead: number;
  /** Adds a meal as if given on the other phone; returns the stored row. */
  add(meal: FakeMeal): Row;
  /** The fake database's clock: the real time, moved forward by `shift`. */
  now(): number;
  /** Moves the fake database's clock forward, as a test moves the page's clock. */
  shift(ms: number): void;
};

const mealId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Gives a child the points of a care (US-43), as the database does with the care. */
export type CareReward = (childId: string, care: "meal" | "poop", points: number) => void;

export async function fakeSupabaseMeals(
  page: Page,
  start: FakeMeal[] = [],
  reward: CareReward = () => {},
): Promise<FakeMeals> {
  let created = 0;
  let shifted = 0;
  const fake: FakeMeals = {
    list: [],
    fed: [],
    cleaned: [],
    cleanPoints: [],
    lastRead: 0,
    now: () => Date.now() + shifted,
    shift(ms) {
      shifted += ms;
    },
    add(meal) {
      created++;
      const row: Row = {
        id: meal.id ?? mealId(2000 + created),
        eaten_at: new Date(fake.now()).toISOString(),
        cleaned_at: null,
        ...meal,
      };
      fake.list.push(row);
      return row;
    },
  };
  for (const meal of start) fake.add(meal);

  await page.route("**/rest/v1/meals*", (route) => {
    fake.lastRead = performance.now();
    return route.fulfill({
      json: [...fake.list].sort((a, b) => b.eaten_at.localeCompare(a.eaten_at)),
    });
  });

  // Like feed(): a meal now, unless the creature ate less than `full_minutes` ago.
  await page.route("**/rest/v1/rpc/feed*", (route) => {
    const { child, full_minutes, care_points } = route.request().postDataJSON();
    fake.fed.push({ child, full_minutes, care_points });
    const full = fake.list.some(
      (row) =>
        row.child_id === child && Date.parse(row.eaten_at) > fake.now() - full_minutes * 60_000,
    );
    if (full) {
      return route.fulfill({
        status: 400,
        json: { code: "P0001", message: "still_full", details: null, hint: null },
      });
    }
    const meal = fake.add({ child_id: child });
    reward(child, "meal", care_points);
    return route.fulfill({ json: meal });
  });
  // Like clean_poop(): cleans the poop of a meal of the family, once.
  await page.route("**/rest/v1/rpc/clean_poop*", (route) => {
    const { meal: id, care_points } = route.request().postDataJSON();
    fake.cleaned.push(id);
    fake.cleanPoints.push(care_points);
    const meal = fake.list.find((row) => row.id === id);
    const raised = (message: string) =>
      route.fulfill({ status: 400, json: { code: "P0001", message, details: null, hint: null } });
    if (!meal) return raised("meal_gone");
    if (meal.cleaned_at) return raised("poop_cleaned");
    meal.cleaned_at = new Date(fake.now()).toISOString();
    reward(meal.child_id, "poop", care_points);
    return route.fulfill({ json: meal });
  });
  return fake;
}
