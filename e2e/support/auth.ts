import { expect, type Page } from "@playwright/test";
import { fakeSupabaseChildren, LEA, type FakeChild, type FakeChildren } from "./children";
import { EXISTING_FAMILY, fakeSupabaseFamily, type FakeAccount, type FakeFamily } from "./family";
import { fakeSupabaseMeals, type FakeMeal, type FakeMeals } from "./meals";
import { fakeSupabaseSleeps, type FakeSleep, type FakeSleeps } from "./sleeps";
import { fakeSupabaseMissions, type FakeMission, type FakeMissions } from "./missions";
import { fakeSupabaseRoutines, type FakeRoutine, type FakeRoutines } from "./routines";
import { fakeSupabasePoints, type FakePointEvent, type FakePoints } from "./points";
import { fakeSupabaseRealtime, type FakeRealtime } from "./realtime";

/**
 * Fake Supabase Auth: the browser's calls are intercepted, so tests never send a real e-mail.
 * Works with any Supabase URL (local fake, preview or production).
 */

export const TEST_EMAIL = "parent@example.com";
export const VALID_CODE = "123456";

const user = {
  id: "00000000-0000-4000-8000-000000000001",
  aud: "authenticated",
  role: "authenticated",
  email: TEST_EMAIL,
  app_metadata: { provider: "email" },
  user_metadata: {},
  created_at: "2026-12-08T10:00:00.000Z",
};

function session() {
  const now = Math.floor(Date.now() / 1000);
  // Shaped like a JWT; the fake server never checks it.
  const payload = Buffer.from(JSON.stringify({ sub: user.id, exp: now + 3600 })).toString(
    "base64url",
  );
  return {
    access_token: `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: "fake-refresh-token",
    user,
  };
}

export type FakeAuth = {
  codeRequests: string[];
  /** How many times the app asked to erase the family's children. */
  resets: number;
  account: FakeAccount;
  children: FakeChildren;
  points: FakePoints;
  missions: FakeMissions;
  routines: FakeRoutines;
  meals: FakeMeals;
  sleeps: FakeSleeps;
  realtime: FakeRealtime;
};

/**
 * What the fake Supabase holds: the parent's family (null for none), its children, points,
 * missions, routines, meals and sleeps.
 */
export type FakeData = {
  family?: FakeFamily | null;
  children?: FakeChild[];
  points?: FakePointEvent[];
  missions?: FakeMission[];
  routines?: FakeRoutine[];
  meals?: FakeMeal[];
  sleeps?: FakeSleep[];
};

/**
 * Intercepts Supabase Auth calls (only VALID_CODE signs in) and the data calls. By default
 * the parent has a family with one child, Léa.
 */
export async function fakeSupabaseAuth(page: Page, data: FakeData = {}): Promise<FakeAuth> {
  const account = await fakeSupabaseFamily(
    page,
    data.family === undefined ? EXISTING_FAMILY : data.family,
  );
  const children = await fakeSupabaseChildren(page, data.children ?? [LEA]);
  const points = await fakeSupabasePoints(page, user.id, data.points);
  const missions = await fakeSupabaseMissions(page, points, data.missions);
  const routines = await fakeSupabaseRoutines(page, points, data.routines);
  // Like the database (US-43): a meal or a poop cleaned gives its points with it.
  const meals = await fakeSupabaseMeals(page, data.meals, (child_id, category_id, earned) =>
    points.add({ child_id, category_id, points: earned }),
  );
  const sleeps = await fakeSupabaseSleeps(page, data.sleeps);
  const realtime = await fakeSupabaseRealtime(page);
  // Like the database (US-46): undoing a routine's points unticks its last gesture.
  points.onRemoved = ({ id, routine_id, routine_day }) => {
    if (!routine_id || !routine_day) return;
    routines.untickLast(routine_id, routine_day);
    realtime.remove(id, "routine_ticks");
  };
  const fake: FakeAuth = {
    codeRequests: [],
    resets: 0,
    account,
    children,
    points,
    missions,
    routines,
    meals,
    sleeps,
    realtime,
  };
  await page.route("**/rest/v1/rpc/reset_family*", (route) => {
    fake.resets++;
    children.list.length = 0;
    points.events.length = 0;
    missions.list.length = 0;
    routines.list = [];
    routines.ticks = [];
    meals.list.length = 0;
    sleeps.list = [];
    return route.fulfill({ status: 204 });
  });
  await page.route("**/auth/v1/otp*", async (route) => {
    fake.codeRequests.push(route.request().postDataJSON().email);
    await route.fulfill({ json: {} });
  });
  await page.route("**/auth/v1/verify*", async (route) => {
    if (route.request().postDataJSON().token === VALID_CODE) {
      return route.fulfill({ json: session() });
    }
    await route.fulfill({
      status: 403,
      json: {
        code: 403,
        error_code: "otp_expired",
        msg: "Token has expired or is invalid",
      },
    });
  });
  await page.route("**/auth/v1/token*", (route) => route.fulfill({ json: session() }));
  await page.route("**/auth/v1/logout*", (route) => route.fulfill({ status: 204 }));
  return fake;
}

/** Signs in through the real sign-in screen, against the fake Supabase. */
export async function signIn(page: Page, data: FakeData = {}): Promise<FakeAuth> {
  const fake = await fakeSupabaseAuth(page, data);
  await page.goto("/");
  await page.getByLabel("Ton adresse e-mail").fill(TEST_EMAIL);
  await page.getByRole("button", { name: "Recevoir un code" }).click();
  await page.getByLabel("Code reçu par e-mail").fill(VALID_CODE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  // A parent with a family lands on the children, the others on the family screen.
  const landing =
    data.family === null
      ? page.getByRole("button", { name: "Créer notre famille" })
      : page.getByRole("link", { name: "Réglages" });
  await expect(landing).toBeVisible();
  return fake;
}

/** Opens a child's creature from the home page. */
export async function openChild(page: Page, firstName = LEA.first_name) {
  await page.getByRole("link", { name: new RegExp(`^${firstName},`) }).click();
  await expect(page.getByRole("heading", { level: 1, name: firstName })).toBeVisible();
  await expect(page.getByRole("button", { name: "Donner des points" })).toBeVisible();
}

/**
 * Waits for the app to listen to Realtime, and for the reads it makes once its channels are joined:
 * the children, then the points, the missions, the routines, the meals and the sleeps. A change made by the test in between could show
 * a mix of both.
 */
export async function listening(fake: FakeAuth) {
  await expect.poll(() => fake.realtime.joined("point_events")).toBeGreaterThan(0);
  await expect.poll(() => fake.points.lastRead > fake.realtime.joinedAt("point_events")).toBe(true);
  await expect.poll(() => fake.realtime.joined("missions")).toBeGreaterThan(0);
  await expect.poll(() => fake.missions.lastRead > fake.realtime.joinedAt("missions")).toBe(true);
  await expect.poll(() => fake.realtime.joined("routines")).toBeGreaterThan(0);
  await expect.poll(() => fake.routines.lastRead > fake.realtime.joinedAt("routines")).toBe(true);
  await expect.poll(() => fake.realtime.joined("meals")).toBeGreaterThan(0);
  await expect.poll(() => fake.meals.lastRead > fake.realtime.joinedAt("meals")).toBe(true);
  await expect.poll(() => fake.realtime.joined("sleeps")).toBeGreaterThan(0);
  await expect.poll(() => fake.sleeps.lastRead > fake.realtime.joinedAt("sleeps")).toBe(true);
}

/**
 * Waits for the app to read the points again after `since` (a performance.now() taken before the
 * change): the points are read last, so the change has been read.
 */
export async function readSince(fake: FakeAuth, since: number) {
  await expect.poll(() => fake.points.lastRead > since).toBe(true);
}

/** Signs in, then opens the default child's creature. */
export async function signInToChild(page: Page, data: FakeData = {}): Promise<FakeAuth> {
  const fake = await signIn(page, data);
  await openChild(page);
  return fake;
}
