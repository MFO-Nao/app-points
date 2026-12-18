import { expect, type Page } from "@playwright/test";
import { MAX_POINTS_PER_GIFT, UNDO_WINDOW_MINUTES } from "../../src/config/game";

/** Fake Supabase data API for the family's points: totals, points given, history and undo. */

/** An ordinary gift, for the tests where how many points and why do not matter. */
export const GIFT = { points: Math.min(10, MAX_POINTS_PER_GIFT), reason: "A mis la table" };

/** Opens the « Donner des points » sheet. */
export async function openSheet(page: Page) {
  const sheet = page.getByRole("dialog", { name: "Donner des points" });
  // The sheet of the gift before closes once its points are saved: a tap while it closes is lost.
  await expect(sheet).toBeHidden();
  await page.getByRole("button", { name: "Donner des points" }).click();
  await expect(sheet).toBeVisible();
  return sheet;
}

/** Gives points as a parent does: how many, why, then « Donner ». */
export async function give(page: Page, gift: { points: number; reason: string } = GIFT) {
  const sheet = await openSheet(page);
  await sheet.getByLabel("Nombre de points").fill(String(gift.points));
  await sheet.getByLabel("Motif").fill(gift.reason);
  await sheet.getByRole("button", { name: "Donner" }).click();
}

/** A point in the fake database; all but the child and the points get defaults. */
export type FakePointEvent = {
  id?: string;
  child_id: string;
  category_id?: string;
  reason?: string | null;
  points: number;
  given_by?: string | null;
  given_at?: string;
  /** The mission these points rewarded (US-37). */
  mission_id?: string | null;
  /** The routine these points rewarded, and the phone's day it was finished (US-46). */
  routine_id?: string | null;
  routine_day?: string | null;
};

type Row = Required<FakePointEvent>;

export type FakePoints = {
  /** Every point the fake database holds, the starting ones first. */
  events: Row[];
  /** The bodies the app sent to point_events, in order. */
  sent: unknown[];
  /** When the app last asked for the totals (performance.now()), 0 before it does. */
  lastRead: number;
  /** Adds a point as if given elsewhere; returns the stored row. */
  add(event: FakePointEvent): Row;
  /** Called for each point undone, as the database's triggers are (US-46). */
  onRemoved?: (event: Row) => void;
};

const eventId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** PostgREST's `column=eq.value` parameters. */
function eq(url: URL, column: string): string | undefined {
  return url.searchParams.get(column)?.replace(/^eq\./, "");
}

export async function fakeSupabasePoints(
  page: Page,
  parentId: string,
  start: FakePointEvent[] = [],
): Promise<FakePoints> {
  let created = 0;
  const fake: FakePoints = {
    events: [],
    sent: [],
    lastRead: 0,
    add(event) {
      created++;
      const row: Row = {
        id: event.id ?? eventId(created),
        // Points given by category, before US-22, have no reason.
        category_id: "free",
        reason: event.category_id ? null : GIFT.reason,
        mission_id: null,
        routine_id: null,
        routine_day: null,
        given_by: event.given_by === undefined ? parentId : event.given_by,
        // Spread one millisecond apart, so the order is the order of creation.
        given_at: event.given_at ?? new Date(Date.now() + created).toISOString(),
        ...event,
      } as Row;
      fake.events.push(row);
      return row;
    },
  };
  for (const event of start) fake.add(event);

  await page.route("**/rest/v1/child_points*", (route) => {
    const totals = new Map<string, number>();
    for (const event of fake.events) {
      totals.set(event.child_id, (totals.get(event.child_id) ?? 0) + event.points);
    }
    fake.lastRead = performance.now();
    return route.fulfill({
      json: [...totals].map(([child_id, total]) => ({ child_id, total })),
    });
  });

  await page.route("**/rest/v1/point_events*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      fake.sent.push(body);
      const { child_id, points, reason } = body;
      // .single() asks PostgREST for one object rather than a list.
      return route.fulfill({ status: 201, json: fake.add({ child_id, points, reason }) });
    }
    if (request.method() === "DELETE") {
      // Like the database's policy: this parent's own point, within the undo window.
      const id = eq(url, "id");
      const index = fake.events.findIndex(
        (event) =>
          event.id === id &&
          event.given_by === parentId &&
          Date.now() - Date.parse(event.given_at) < UNDO_WINDOW_MINUTES * 60_000,
      );
      const removed = index >= 0 ? fake.events.splice(index, 1) : [];
      for (const event of removed) fake.onRemoved?.(event);
      return route.fulfill({ json: removed.map((event) => ({ id: event.id })) });
    }
    // History: one child's points, newest first, one page at a time.
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? 1000);
    const rows = fake.events
      .filter((event) => event.child_id === eq(url, "child_id"))
      .sort((a, b) => b.given_at.localeCompare(a.given_at));
    return route.fulfill({ json: rows.slice(offset, offset + limit) });
  });
  return fake;
}
