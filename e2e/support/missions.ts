import type { Page } from "@playwright/test";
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
  /** When the app last read the missions (performance.now()), 0 before it does. */
  lastRead: number;
  /** Adds a mission as if launched elsewhere; returns the stored row. */
  add(mission: FakeMission): Row;
};

const missionId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export async function fakeSupabaseMissions(
  page: Page,
  start: FakeMission[] = [],
): Promise<FakeMissions> {
  let created = 0;
  const fake: FakeMissions = {
    list: [],
    sent: [],
    lastRead: 0,
    add(mission) {
      created++;
      const minutes = mission.duration_minutes ?? MISSION.minutes;
      // Like the database: the mission starts now and ends after its duration.
      const start = mission.created_at ? Date.parse(mission.created_at) : Date.now();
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
        (row) => row.child_id === body.child_id && Date.parse(row.ends_at) > Date.now(),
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
        json: fake.add({ child_id, title, points, duration_minutes }),
      });
    }
    if (request.method() === "DELETE") {
      const id = new URL(request.url()).searchParams.get("id")?.replace(/^eq\./, "");
      fake.list = fake.list.filter((row) => row.id !== id);
      return route.fulfill({ status: 204 });
    }
    fake.lastRead = performance.now();
    return route.fulfill({
      json: [...fake.list].sort((a, b) => b.ends_at.localeCompare(a.ends_at)),
    });
  });
  return fake;
}
