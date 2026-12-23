import { expect, test, type Page } from "@playwright/test";
import { STAGES } from "../src/config/game";
import { listening, signInToChild } from "./support/auth";
import { LEA } from "./support/children";
import { give, GIFT } from "./support/points";

/** Records every Content Security Policy violation the page reports, from its first script on. */
async function recordViolations(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = seen;
    document.addEventListener("securitypolicyviolation", (event) => {
      seen.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  const errors: string[] = [];
  page.on("console", (message) => {
    if (/content security policy|refused to/i.test(message.text())) errors.push(message.text());
  });
  return async () => {
    const violations = await page.evaluate(
      () => (window as unknown as { cspViolations: string[] }).cspViolations,
    );
    return [...violations, ...errors];
  };
}

const HEADERS = {
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

test("every route sends the security headers, icons and manifest included", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const manifest = await page.locator('link[rel="manifest"]').getAttribute("href");
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  const manifestIcon = (await (await request.get(manifest!)).json()).icons[0].src as string;
  const routes = [
    "/",
    "/reglages",
    "/demo/creature",
    "/confidentialite",
    manifest!,
    manifestIcon,
    appleIcon!,
  ];

  for (const route of routes) {
    const response = await request.get(route);
    expect(response.ok(), `${route} should respond`).toBe(true);
    const headers = response.headers();
    expect(headers, route).toMatchObject(HEADERS);
    const policy = headers["content-security-policy"];
    expect(policy, route).toContain("frame-ancestors 'none'");
    expect(policy, route).toContain("object-src 'none'");
    expect(policy, route).toMatch(/connect-src 'self' https:\/\/\S+ wss:\/\/\S+/);
  }
});

test("signing in, giving points and a celebration break no rule of the policy", async ({
  page,
}) => {
  const violations = await recordViolations(page);
  const baby = STAGES[1];
  const fake = await signInToChild(page, {
    points: [{ child_id: LEA.id, points: baby.threshold - GIFT.points }],
  });
  await listening(fake);

  await give(page);
  const celebration = page.getByRole("dialog", { name: /éclos/ });
  await expect(celebration).toBeVisible();

  expect(await violations()).toEqual([]);
});

test("the history, the settings and the demo break no rule of the policy", async ({ page }) => {
  const violations = await recordViolations(page);
  await signInToChild(page, { points: [{ child_id: LEA.id, points: GIFT.points }] });

  await page.getByRole("link", { name: "Historique" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Historique/ })).toBeVisible();
  expect(await violations()).toEqual([]);

  await page.goto("/reglages");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await violations()).toEqual([]);

  await page.goto("/demo/creature");
  await expect(page.locator("svg").first()).toBeVisible();
  expect(await violations()).toEqual([]);
});
