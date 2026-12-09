import { expect, type Page } from "@playwright/test";
import { EXISTING_FAMILY, fakeSupabaseFamily, type FakeFamily } from "./family";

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

export type FakeAuth = { codeRequests: string[] };

/**
 * Intercepts Supabase Auth calls (only VALID_CODE signs in) and the family data calls.
 * By default the parent already has a family; pass null for a parent without one.
 */
export async function fakeSupabaseAuth(
  page: Page,
  family: FakeFamily | null = EXISTING_FAMILY,
): Promise<FakeAuth> {
  await fakeSupabaseFamily(page, family);
  const fake: FakeAuth = { codeRequests: [] };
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
export async function signIn(page: Page, family: FakeFamily | null = EXISTING_FAMILY) {
  await fakeSupabaseAuth(page, family);
  await page.goto("/");
  await page.getByLabel("Ton adresse e-mail").fill(TEST_EMAIL);
  await page.getByRole("button", { name: "Recevoir un code" }).click();
  await page.getByLabel("Code reçu par e-mail").fill(VALID_CODE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  // A parent with a family lands on the creature, the others on the family screen.
  const landing = family
    ? page.getByRole("button", { name: "Donner des points" })
    : page.getByRole("button", { name: "Créer notre famille" });
  await expect(landing).toBeVisible();
}
