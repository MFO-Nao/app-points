import type { Page } from "@playwright/test";
import { STAGES } from "../../src/config/game";
import { progressFor } from "../../src/domain/progress";

/** Fake Supabase data API for the family's children: list, add, and save an outfit. */

export type FakeChild = { id: string; first_name: string; color: string; accessories?: string[] };

/** The child of the default test family. */
export const LEA: FakeChild = {
  id: "00000000-0000-4000-8000-0000000000c1",
  first_name: "Léa",
  color: "mint",
};

export type FakeChildren = {
  /** The family's children as the fake database holds them. */
  list: FakeChild[];
  /** The outfits the app saved, in order. */
  outfits: string[][];
};

/** `children` is the family's list at first; changes are kept for the page's lifetime. */
export async function fakeSupabaseChildren(
  page: Page,
  children: FakeChild[] = [LEA],
): Promise<FakeChildren> {
  const fake: FakeChildren = {
    list: children.map((child) => ({ accessories: [], ...child })),
    outfits: [],
  };
  await page.route("**/rest/v1/children*", async (route) => {
    const request = route.request();
    if (request.method() === "PATCH") {
      const id = new URL(request.url()).searchParams.get("id")?.replace(/^eq\./, "");
      const { accessories } = request.postDataJSON();
      fake.outfits.push(accessories);
      const child = fake.list.find((candidate) => candidate.id === id);
      if (child) child.accessories = accessories;
      return route.fulfill({ json: child ? [{ id }] : [] });
    }
    if (request.method() !== "POST") return route.fulfill({ json: fake.list });
    const { first_name, color } = request.postDataJSON();
    const child = {
      id: `00000000-0000-4000-8000-${String(fake.list.length + 1).padStart(12, "0")}`,
      first_name,
      color,
      accessories: [],
    };
    fake.list.push(child);
    // .single() asks PostgREST for one object rather than a list.
    await route.fulfill({ status: 201, json: child });
  });
  return fake;
}

/** The accessible name of a child's card on the home page, for a total of points. */
export function cardName(firstName: string, total: number): string {
  const { stage, next, pointsToNext } = progressFor(total, STAGES);
  const remaining = next ? `Encore ${pointsToNext} pts avant ${next.label}` : "Forme finale";
  return `${firstName}, ${stage.label.toLowerCase()}, ${total} points. ${remaining}`;
}
