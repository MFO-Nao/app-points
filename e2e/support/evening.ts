import type { Page } from "@playwright/test";
import { listening, signIn, type FakeData } from "./auth";
import { LEA } from "./children";

/**
 * Half a minute before the evening routine (19:00 to 21:00, every day): today, or yesterday when
 * the test runs before then, so the page's clock is never ahead of the session it was given.
 */
export function beforeEvening(): Date {
  const at = new Date();
  at.setHours(18, 59, 30, 0);
  if (at.getTime() > Date.now()) at.setDate(at.getDate() - 1);
  return at;
}

/** A minute into the evening routine. */
export function inEvening(): Date {
  const at = beforeEvening();
  at.setMinutes(at.getMinutes() + 1);
  return at;
}

/** Signs in at `time`, the page's clock in the test's hands, with Léa's evening routine. */
export async function openAt(page: Page, time: Date, data: FakeData = {}) {
  await page.clock.install({ time });
  const fake = await signIn(page, { routines: [{ child_id: LEA.id }], ...data });
  await listening(fake);
  return fake;
}
