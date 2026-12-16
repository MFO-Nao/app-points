import type { Page } from "@playwright/test";
import { MISSION_CATEGORY } from "../../src/features/history/historyLabels";
import type { FakePoints } from "./points";
import { MISSION_DURATIONS_MINUTES } from "../../src/config/game";

/** Fake Supabase data API for the family's missions: list, launch and withdraw. */

/** A mission in the fake database; all but the child get defaults. */
export type FakeMission = {
  id?: string;
  child_id: string;
  title?: string;
  points?: number;
  duration_minutes?: number;
  created_at?: string;
  ends_at?: string;
};

type Row = Required<FakeMission>;

/** Missions a child may have running at once, a safety net of the database (US-36). */
export const MISSIONS_RUNNING_CAP = 20;

/** An ordinary mission, for the tests where what it asks does not matter. */
export const MISSION = {
  title: "Ranger ta chambre",
  points: 20,
  minutes: MISSION_DURATIONS_MINUTES[0],
};

export type FakeMissions = {
  /** Every mission the fake database holds. */
  list: Row[];
  /** The bodies the app sent to missions, in order. */
  sent: unknown[];
  /** The missions the app asked complete_mission() to reward, in order. */
  completed: string[];
  /** When the app last read the missions (performance.now()), 0 before it does. */
  lastRead: number;
  /** The fake database's clock: the real time, moved forward by `shift`. */
  now(): number;
  /** Moves the fake database's clock forward, as a test moves the page's clock. */
  shift(ms: number): void;
  /** The missions the app asked relaunch_mission() to start again, in order. */
  relaunched: string[];
  /** Adds a mission as if launched elsewhere; returns the stored row. */
  add(mission: FakeMission): Row;
};

const missionId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** An error raised by an SQL function, as PostgREST answers it. */
const raised = (message: string) => ({
  status: 400,
  json: { code: "P0001", message, details: null, hint: null },
});

export async function fakeSupabaseMissions(
  page: Page,
  points: FakePoints,
  start: FakeMission[] = [],
): Promise<FakeMissions> {
  let created = 0;
  let shifted = 0;
  const fake: FakeMissions = {
    list: [],
    sent: [],
    completed: [],
    relaunched: [],
    now: () => Date.now() + shifted,
    shift(ms) {
      shifted += ms;
    },
    lastRead: 0,
    add(mission) {
      created++;
      const minutes = mission.duration_minutes ?? MISSION.minutes;
      // Like the database: the mission starts now and ends after its duration.
      const start = mission.created_at ? Date.parse(mission.created_at) : fake.now();
      const row: Row = {
        id: mission.id ?? missionId(1000 + created),
        title: MISSION.title,
        points: MISSION.points,
        duration_minutes: minutes,
        created_at: new Date(start).toISOString(),
        ends_at: new Date(start + minutes * 60_000).toISOString(),
        ...mission,
      };
      fake.list.push(row);
      return row;
    },
  };
  for (const mission of start) fake.add(mission);

  await page.route("**/rest/v1/missions*", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      fake.sent.push(body);
      const running = fake.list.filter(
        (row) => row.child_id === body.child_id && Date.parse(row.ends_at) > fake.now(),
      );
      if (running.length >= MISSIONS_RUNNING_CAP) {
        return route.fulfill({
          status: 400,
          json: { code: "P0001", message: "too_many_missions", details: null, hint: null },
        });
      }
      const { child_id, title, points, duration_minutes } = body;
      // .single() asks PostgREST for one object rather than a list.
      return route.fulfill({
        status: 201,
        json: { ...fake.add({ child_id, title, points, duration_minutes }), point_events: null },
      });
    }
    if (request.method() === "DELETE") {
      const id = new URL(request.url()).searchParams.get("id")?.replace(/^eq\./, "");
      fake.list = fake.list.filter((row) => row.id !== id);
      return route.fulfill({ status: 204 });
    }
    fake.lastRead = performance.now();
    // Like PostgREST's one-to-one embedding: the points that rewarded the mission, or null.
    const reward = (id: string) => {
      const event = points.events.find(({ mission_id }) => mission_id === id);
      return event ? { id: event.id } : null;
    };
    return route.fulfill({
      json: [...fake.list]
        .sort((a, b) => b.ends_at.localeCompare(a.ends_at))
        .map((row) => ({ ...row, point_events: reward(row.id) })),
    });
  });

  // Like complete_mission(): the points of a running mission of the family, once.
  await page.route("**/rest/v1/rpc/complete_mission*", (route) => {
    const { mission: id } = route.request().postDataJSON();
    fake.completed.push(id);
    const mission = fake.list.find((row) => row.id === id);
    if (!mission) return route.fulfill(raised("mission_gone"));
    if (points.events.some(({ mission_id }) => mission_id === id)) {
      return route.fulfill(raised("mission_done"));
    }
    if (Date.parse(mission.ends_at) <= fake.now()) return route.fulfill(raised("mission_expired"));
    const event = points.add({
      child_id: mission.child_id,
      category_id: MISSION_CATEGORY,
      reason: mission.title,
      points: mission.points,
      mission_id: mission.id,
    });
    return route.fulfill({ json: event });
  });
  // Like relaunch_mission(): an expired mission of the family starts again, the same, from now.
  await page.route("**/rest/v1/rpc/relaunch_mission*", (route) => {
    const { mission: id } = route.request().postDataJSON();
    fake.relaunched.push(id);
    const mission = fake.list.find((row) => row.id === id);
    if (!mission) return route.fulfill(raised("mission_gone"));
    if (points.events.some(({ mission_id }) => mission_id === id)) {
      return route.fulfill(raised("mission_done"));
    }
    if (Date.parse(mission.ends_at) > fake.now()) return route.fulfill(raised("mission_running"));
    mission.created_at = new Date(fake.now()).toISOString();
    mission.ends_at = new Date(fake.now() + mission.duration_minutes * 60_000).toISOString();
    return route.fulfill({ json: { ...mission, point_events: null } });
  });
  return fake;
}
