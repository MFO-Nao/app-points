import type { Page } from "@playwright/test";

/** Fake Supabase data API for the family's points: the totals view and the points given. */

export type FakePointEvent = { child_id: string; category_id: string; points: number };

export type FakePoints = {
  /** Every point the fake database holds, the starting ones first. */
  events: FakePointEvent[];
  /** The bodies the app sent to point_events, in order. */
  sent: unknown[];
};

export async function fakeSupabasePoints(
  page: Page,
  parentId: string,
  start: FakePointEvent[] = [],
): Promise<FakePoints> {
  const fake: FakePoints = { events: [...start], sent: [] };
  await page.route("**/rest/v1/child_points*", (route) => {
    const totals = new Map<string, number>();
    for (const event of fake.events) {
      totals.set(event.child_id, (totals.get(event.child_id) ?? 0) + event.points);
    }
    return route.fulfill({
      json: [...totals].map(([child_id, total]) => ({ child_id, total })),
    });
  });
  await page.route("**/rest/v1/point_events*", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    fake.sent.push(body);
    const { child_id, category_id, points } = body;
    fake.events.push({ child_id, category_id, points });
    // .single() asks PostgREST for one object rather than a list.
    await route.fulfill({
      status: 201,
      json: {
        id: `00000000-0000-4000-8000-${String(fake.events.length).padStart(12, "0")}`,
        child_id,
        category_id,
        points,
        given_by: parentId,
        given_at: new Date().toISOString(),
      },
    });
  });
  return fake;
}
