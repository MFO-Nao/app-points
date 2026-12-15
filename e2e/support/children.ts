import type { Page } from "@playwright/test";
import { STAGES, type SpeciesId } from "../../src/config/game";
import { pointsText, shortPointsText } from "../../src/components/ui/pointsText";
import { progressFor } from "../../src/domain/progress";

/** Fake Supabase data API for the family's children: list, add, and save an outfit. */

/** A row of the fake database; without a species, the child gets the default of the real one. */
export type FakeChild = {
  id: string;
  first_name: string;
  color: string;
  species?: SpeciesId;
  accessories?: string[];
};

const DEFAULT_SPECIES: SpeciesId = "dragon";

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
/** Children a family may have (supabase/migrations, US-29). */
export const CHILDREN_PER_FAMILY = 20;

export async function fakeSupabaseChildren(
  page: Page,
  children: FakeChild[] = [LEA],
): Promise<FakeChildren> {
  const fake: FakeChildren = {
    list: children.map((child) => ({ accessories: [], species: DEFAULT_SPECIES, ...child })),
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
    // Like the database since US-29: a family has at most CHILDREN_PER_FAMILY children.
    if (fake.list.length >= CHILDREN_PER_FAMILY) {
      return route.fulfill({
        status: 400,
        json: { code: "P0001", message: "too_many_children", details: null, hint: null },
      });
    }
    const { first_name, color, species = DEFAULT_SPECIES } = request.postDataJSON();
    const child = {
      id: `00000000-0000-4000-8000-${String(fake.list.length + 1).padStart(12, "0")}`,
      first_name,
      color,
      species,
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
  const remaining = next
    ? `Encore ${shortPointsText(pointsToNext)} avant ${next.label}`
    : "Forme finale";
  return `${firstName}, ${stage.label.toLowerCase()}, ${pointsText(total)}. ${remaining}`;
}
