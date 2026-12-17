import type { Page } from "@playwright/test";

/** Fake Supabase data API for the creatures' meals (US-39): list, and feed(). */

/** A meal in the fake database; all but the child get defaults. */
export type FakeMeal = { id?: string; child_id: string; eaten_at?: string };

type Row = Required<FakeMeal>;

export type FakeMeals = {
  /** Every meal the fake database holds. */
  list: Row[];
  /** The children the app asked feed() for, in order, with the full time it sent. */
  fed: { child: string; full_minutes: number }[];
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

export async function fakeSupabaseMeals(page: Page, start: FakeMeal[] = []): Promise<FakeMeals> {
  let created = 0;
  let shifted = 0;
  const fake: FakeMeals = {
    list: [],
    fed: [],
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
    const { child, full_minutes } = route.request().postDataJSON();
    fake.fed.push({ child, full_minutes });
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
    return route.fulfill({ json: fake.add({ child_id: child }) });
  });
  return fake;
}
