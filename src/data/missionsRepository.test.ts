import { describe, expect, it, vi } from "vitest";
import { MAX_POINTS_PER_GIFT, MISSION_DURATIONS_MINUTES } from "@/config/game";
import { createMissionsRepository } from "./missionsRepository";

const LEA = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const MISSION_ID = "4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a";
const FAMILY = "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b";
const [DURATION] = MISSION_DURATIONS_MINUTES;

type Response = { data: unknown; error: { message: string } | null; status: number };

const ok = (data: unknown, status = 200): Response => ({ data, error: null, status });
const failed = (status: number, message = "boom"): Response => ({
  data: null,
  error: { message },
  status,
});

/** A chainable fake of the few PostgREST builder calls the repository makes. */
function fakeClient(response: Response | Error) {
  const answer = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  const thenable = {
    then: (resolve: (value: Response) => unknown, reject: (error: unknown) => unknown) =>
      answer().then(resolve, reject),
  };
  const builder: Record<string, ReturnType<typeof vi.fn>> = {
    select: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(() => thenable),
    insert: vi.fn(() => builder),
    single: vi.fn(answer),
    delete: vi.fn(() => builder),
    eq: vi.fn(() => thenable),
  };
  const client = { from: vi.fn(() => builder) };
  return { client, builder, repository: createMissionsRepository(() => client as never) };
}

const MISSION = { title: "Ranger ta chambre", points: 20, durationMinutes: DURATION };

const row = {
  id: MISSION_ID,
  child_id: LEA,
  title: MISSION.title,
  points: MISSION.points,
  duration_minutes: DURATION,
  created_at: "2026-12-16T10:00:00.000Z",
  ends_at: "2026-12-16T10:30:00.000Z",
};

const mission = {
  id: MISSION_ID,
  childId: LEA,
  title: MISSION.title,
  points: MISSION.points,
  durationMinutes: DURATION,
  createdAt: row.created_at,
  endsAt: row.ends_at,
};

describe("missionsRepository.listMissions", () => {
  it("reads the family's missions, the latest ending first", async () => {
    const { client, builder, repository } = fakeClient(ok([row]));
    expect(await repository.listMissions()).toEqual({ ok: true, value: [mission] });
    expect(client.from).toHaveBeenCalledWith("missions");
    expect(builder.order).toHaveBeenCalledWith("ends_at", { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(100);
  });

  it("refuses missions of another shape", async () => {
    const { repository } = fakeClient(ok([{ ...row, points: 0 }]));
    expect(await repository.listMissions()).toEqual({ ok: false, reason: "unknown" });
  });

  it("tells a network failure from a server error", async () => {
    expect(await fakeClient(failed(0)).repository.listMissions()).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(new TypeError("offline")).repository.listMissions()).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(failed(500)).repository.listMissions()).toEqual({
      ok: false,
      reason: "unknown",
    });
  });
});

describe("missionsRepository.launchMission", () => {
  it("sends the child, the title tidied, the points and the duration; the database does the rest", async () => {
    const { client, builder, repository } = fakeClient(ok(row));
    const result = await repository.launchMission(LEA, {
      ...MISSION,
      title: `  ${MISSION.title.replace(" ", "   ")} `,
    });
    expect(result).toEqual({ ok: true, value: mission });
    expect(client.from).toHaveBeenCalledWith("missions");
    expect(builder.insert).toHaveBeenCalledWith({
      child_id: LEA,
      title: MISSION.title,
      points: MISSION.points,
      duration_minutes: DURATION,
    });
  });

  it.each([
    ["an empty title", { ...MISSION, title: "  " }],
    ["no points", { ...MISSION, points: 0 }],
    ["more points than a gift", { ...MISSION, points: MAX_POINTS_PER_GIFT + 1 }],
    ["a duration the game does not offer", { ...MISSION, durationMinutes: DURATION + 1 }],
  ])("sends nothing for %s", async (_, wrong) => {
    const { client, repository } = fakeClient(ok(row));
    expect(await repository.launchMission(LEA, wrong)).toEqual({ ok: false, reason: "unknown" });
    expect(client.from).not.toHaveBeenCalled();
  });

  it("tells when the child has too many missions running", async () => {
    const { repository } = fakeClient(failed(400, "too_many_missions"));
    expect(await repository.launchMission(LEA, MISSION)).toEqual({
      ok: false,
      reason: "too-many",
    });
  });

  it("tells a network failure", async () => {
    const { repository } = fakeClient(failed(0));
    expect(await repository.launchMission(LEA, MISSION)).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("missionsRepository.withdrawMission", () => {
  it("deletes the mission, even one already gone", async () => {
    const { client, builder, repository } = fakeClient(ok(null, 204));
    expect(await repository.withdrawMission(MISSION_ID)).toEqual({ ok: true, value: undefined });
    expect(client.from).toHaveBeenCalledWith("missions");
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", MISSION_ID);
  });

  it("tells a network failure", async () => {
    expect(await fakeClient(failed(0)).repository.withdrawMission(MISSION_ID)).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("missionsRepository.watchMissions", () => {
  function fakeRealtime() {
    const listeners: (() => void)[] = [];
    let onStatus: ((status: string) => void) | undefined;
    const channel = {
      on: vi.fn((_type: string, _filter: unknown, callback: () => void) => {
        listeners.push(callback);
        return channel;
      }),
      subscribe: vi.fn((callback: (status: string) => void) => {
        onStatus = callback;
        return channel;
      }),
    };
    const client = { channel: vi.fn(() => channel), removeChannel: vi.fn(async () => "ok") };
    return {
      client,
      channel,
      change: (index: number) => listeners[index]?.(),
      status: (status: string) => onStatus?.(status),
      repository: createMissionsRepository(() => client as never),
    };
  }

  it("listens to the family's missions launched and withdrawn, and stops when asked", () => {
    const realtime = fakeRealtime();
    const listener = vi.fn();
    const stop = realtime.repository.watchMissions(FAMILY, listener);

    expect(realtime.client.channel).toHaveBeenCalledWith(`missions:${FAMILY}`);
    expect(realtime.channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "missions", filter: `family_id=eq.${FAMILY}` },
      expect.any(Function),
    );
    expect(realtime.channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "missions" },
      expect.any(Function),
    );
    realtime.change(0);
    realtime.change(1);
    expect(listener.mock.calls).toEqual([["changed"], ["changed"]]);

    stop();
    expect(realtime.client.removeChannel).toHaveBeenCalledWith(realtime.channel);
  });

  it("asks for a fresh read each time the connection is (re)established", () => {
    const realtime = fakeRealtime();
    const listener = vi.fn();
    realtime.repository.watchMissions(FAMILY, listener);
    realtime.status("CHANNEL_ERROR");
    expect(listener).not.toHaveBeenCalled();
    realtime.status("SUBSCRIBED");
    expect(listener.mock.calls).toEqual([["reconnected"]]);
  });
});
