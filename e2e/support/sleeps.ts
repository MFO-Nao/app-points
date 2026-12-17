import type { Page } from "@playwright/test";

/** Fake Supabase data API for the creatures' sleeps (US-41): list, and set_asleep(). */

/** A child's sleep in the fake database; the time gets a default. */
export type FakeSleep = { child_id: string; asleep: boolean; changed_at?: string };

type Row = Required<FakeSleep>;

export type FakeSleeps = {
  /** Every sleep the fake database holds: one per child who ever went to bed. */
  list: Row[];
  /** What the app asked set_asleep() for, in order. */
  asked: { child: string; asleep: boolean }[];
  /** When the app last read the sleeps (performance.now()), 0 before it does. */
  lastRead: number;
  /** Puts a creature to bed or wakes it up, as if on the other phone; returns the stored row. */
  set(childId: string, asleep: boolean): Row;
};

export async function fakeSupabaseSleeps(page: Page, start: FakeSleep[] = []): Promise<FakeSleeps> {
  const fake: FakeSleeps = {
    list: [],
    asked: [],
    lastRead: 0,
    set(childId, asleep) {
      const row: Row = { child_id: childId, asleep, changed_at: new Date().toISOString() };
      fake.list = [...fake.list.filter((other) => other.child_id !== childId), row];
      return row;
    },
  };
  for (const { child_id, asleep } of start) fake.set(child_id, asleep);

  await page.route("**/rest/v1/sleeps*", (route) => {
    fake.lastRead = performance.now();
    return route.fulfill({ json: fake.list });
  });

  // Like set_asleep(): puts the child's creature to bed, or wakes it up.
  await page.route("**/rest/v1/rpc/set_asleep*", (route) => {
    const { child, asleep } = route.request().postDataJSON();
    fake.asked.push({ child, asleep });
    return route.fulfill({ json: fake.set(child, asleep) });
  });
  return fake;
}
