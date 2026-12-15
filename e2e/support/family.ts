import type { Page, Route } from "@playwright/test";

/**
 * Fake Supabase data API for families: reading the caller's family and the
 * create_family / join_family functions. Row level security itself is tested
 * against a real Postgres in supabase/tests.
 */

export const FAMILY_CODE = "KZ7P4Q";
/** Code of the other parent's family, which has room for one more parent. */
export const OTHER_FAMILY_CODE = "ABC234";
/** Code of a family that already has two parents. */
export const FULL_FAMILY_CODE = "FZFZ22";

export type FakeFamily = { id: string; code: string; parentCount: number };

export const EXISTING_FAMILY: FakeFamily = {
  id: "00000000-0000-4000-8000-0000000000f1",
  code: FAMILY_CODE,
  parentCount: 2,
};

/** How many times the app asked to delete the parent's account. */
/** Wrong family codes an account may send in an hour (supabase/migrations, US-29). */
export const WRONG_CODES_PER_HOUR = 10;

export type FakeAccount = { deletions: number };

const OTHER_FAMILY: FakeFamily = {
  id: "00000000-0000-4000-8000-0000000000f2",
  code: OTHER_FAMILY_CODE,
  parentCount: 1,
};

function raise(route: Route, message: string) {
  return route.fulfill({
    status: 400,
    json: { code: "P0001", message, details: null, hint: null },
  });
}

/** `family` is the signed-in parent's family at first, or null for a parent without one. */
export async function fakeSupabaseFamily(
  page: Page,
  family: FakeFamily | null = EXISTING_FAMILY,
): Promise<FakeAccount> {
  let mine = family;
  const account: FakeAccount = { deletions: 0 };

  await page.route("**/rest/v1/rpc/delete_account*", (route) => {
    account.deletions++;
    mine = null;
    return route.fulfill({ status: 204 });
  });

  await page.route("**/rest/v1/families*", (route) =>
    route.fulfill({
      json: mine
        ? [{ id: mine.id, code: mine.code, family_members: [{ count: mine.parentCount }] }]
        : [],
    }),
  );
  await page.route("**/rest/v1/rpc/create_family*", (route) => {
    if (mine) return raise(route, "already_in_family");
    mine = { id: "00000000-0000-4000-8000-0000000000f3", code: FAMILY_CODE, parentCount: 1 };
    return route.fulfill({ json: { id: mine.id, code: mine.code } });
  });
  // Like the database since US-29: an unknown code answers no family and is counted; after
  // WRONG_CODES_PER_HOUR of them, every attempt is refused.
  let wrongCodes = 0;
  await page.route("**/rest/v1/rpc/join_family*", (route) => {
    const code: string = route.request().postDataJSON().family_code;
    if (wrongCodes >= WRONG_CODES_PER_HOUR) return raise(route, "too_many_attempts");
    if (code === FULL_FAMILY_CODE) return raise(route, "family_full");
    if (code !== OTHER_FAMILY_CODE) {
      wrongCodes++;
      return route.fulfill({ json: { id: null, code: null, created_at: null } });
    }
    mine = { ...OTHER_FAMILY, parentCount: OTHER_FAMILY.parentCount + 1 };
    return route.fulfill({ json: { id: mine.id, code: mine.code } });
  });
  return account;
}
