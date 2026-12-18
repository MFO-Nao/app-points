import type { Page } from "@playwright/test";

/** Fake Supabase data API for the family's routines: list, add, change and delete (US-44). */

/** A routine in the fake database; all but the child get defaults. */
export type FakeRoutine = {
  id?: string;
  child_id: string;
  name?: string;
  icon?: string;
  tasks?: string[];
  points?: number;
  days?: number;
  starts_minutes?: number;
  ends_minutes?: number;
  created_at?: string;
  tasks_changed_at?: string;
};

type Row = Required<FakeRoutine>;

/** Routines a child may have, a safety net of the database (not a game value). */
const ROUTINES_CAP = 20;

/** An ordinary routine, for the tests where what it asks does not matter. */
export const ROUTINE = {
  name: "Routine du soir",
  icon: "moon",
  tasks: ["Se laver les dents", "Mettre son pyjama"],
  points: 10,
  days: 127,
  starts_minutes: 1140,
  ends_minutes: 1260,
};

export type FakeRoutines = {
  /** Every routine the fake database holds. */
  list: Row[];
  /** The bodies the app sent to add a routine, in order. */
  sent: unknown[];
  /** The changes the app sent, with the routine they apply to, in order. */
  updated: { id: string; body: Record<string, unknown> }[];
  /** The routines the app deleted, in order. */
  deleted: string[];
  /** When the app last read the routines (performance.now()), 0 before it does. */
  lastRead: number;
  /** Makes the next requests to routines fail, as without a network, until set back to false. */
  offline: boolean;
  /** The gestures ticked, as the database keeps them. */
  ticks: FakeTick[];
  /** Adds a routine as if prepared elsewhere; returns the stored row. */
  add(routine: FakeRoutine): Row;
};

/** A gesture ticked on a day (« 2026-12-18 »), counted from 0. */
export type FakeTick = { routine_id: string; day: string; task_index: number };

const routineId = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;

const COLUMNS = [
  "id",
  "child_id",
  "name",
  "icon",
  "tasks",
  "points",
  "days",
  "starts_minutes",
  "ends_minutes",
  "tasks_changed_at",
] as const;

/** Only the columns the app asks for, as PostgREST answers. */
const selected = (row: Row) => Object.fromEntries(COLUMNS.map((column) => [column, row[column]]));

export async function fakeSupabaseRoutines(
  page: Page,
  start: FakeRoutine[] = [],
): Promise<FakeRoutines> {
  let created = 0;
  const fake: FakeRoutines = {
    list: [],
    sent: [],
    updated: [],
    deleted: [],
    lastRead: 0,
    offline: false,
    ticks: [],
    add(routine) {
      created++;
      const now = new Date().toISOString();
      const row: Row = {
        id: routine.id ?? routineId(created),
        ...ROUTINE,
        created_at: now,
        tasks_changed_at: now,
        ...routine,
      };
      fake.list.push(row);
      return row;
    },
  };
  for (const routine of start) fake.add(routine);

  await page.route("**/rest/v1/routines*", async (route) => {
    if (fake.offline) return route.abort("internetdisconnected");
    const request = route.request();
    const id = new URL(request.url()).searchParams.get("id")?.replace(/^eq\./, "");
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      fake.sent.push(body);
      if (fake.list.filter((row) => row.child_id === body.child_id).length >= ROUTINES_CAP) {
        return route.fulfill({
          status: 400,
          json: { code: "P0001", message: "too_many_routines", details: null, hint: null },
        });
      }
      // .single() asks PostgREST for one object rather than a list.
      return route.fulfill({ status: 201, json: selected(fake.add(body)) });
    }
    if (request.method() === "PATCH") {
      const body = request.postDataJSON();
      fake.updated.push({ id: id ?? "", body });
      const row = fake.list.find((routine) => routine.id === id);
      if (!row) return route.fulfill({ json: [] });
      // Like the database: new tasks forget the ticks of the day.
      const tasksChanged = JSON.stringify(body.tasks) !== JSON.stringify(row.tasks);
      Object.assign(row, body);
      if (tasksChanged) row.tasks_changed_at = new Date().toISOString();
      return route.fulfill({ json: [selected(row)] });
    }
    if (request.method() === "DELETE") {
      fake.deleted.push(id ?? "");
      fake.list = fake.list.filter((row) => row.id !== id);
      return route.fulfill({ status: 204 });
    }
    fake.lastRead = performance.now();
    return route.fulfill({
      json: [...fake.list].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(selected),
    });
  });
  await page.route("**/rest/v1/routine_ticks*", async (route) => {
    if (fake.offline) return route.abort("internetdisconnected");
    const request = route.request();
    const params = new URL(request.url()).searchParams;
    const eq = (name: string) => params.get(name)?.replace(/^eq\./, "");
    if (request.method() === "POST") {
      const body: FakeTick = request.postDataJSON();
      const routine = fake.list.find(({ id }) => id === body.routine_id);
      if (!routine || body.task_index >= routine.tasks.length) {
        return route.fulfill({
          status: 400,
          json: { code: "P0001", message: "routine_tick_gone", details: null, hint: null },
        });
      }
      // Like on conflict do nothing: ticked once, even from both phones.
      const same = ({ routine_id, day, task_index }: FakeTick) =>
        routine_id === body.routine_id && day === body.day && task_index === body.task_index;
      if (!fake.ticks.some(same)) fake.ticks.push(body);
      return route.fulfill({ status: 201 });
    }
    if (request.method() === "DELETE") {
      fake.ticks = fake.ticks.filter(
        ({ routine_id, day, task_index }) =>
          !(
            routine_id === eq("routine_id") &&
            day === eq("day") &&
            String(task_index) === eq("task_index")
          ),
      );
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: fake.ticks });
  });
  return fake;
}
