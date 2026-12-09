import { describe, expect, it, vi } from "vitest";
import { CATEGORIES } from "@/config/game";
import { createPointsRepository } from "./pointsRepository";

const LEA = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const TOM = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";
const PARENT = "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";
const EVENT_ID = "4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a";

type Response = { data: unknown; error: { message: string } | null; status: number };

const ok = (data: unknown, status = 200): Response => ({ data, error: null, status });
const failed = (status: number): Response => ({ data: null, error: { message: "boom" }, status });

/** A chainable fake of the few PostgREST builder calls the repository makes. */
function fakeClient(response: Response | Error) {
  const answer = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  const builder: Record<string, ReturnType<typeof vi.fn>> = {
    // A select call ends the query for totals, and is chained after insert for points given.
    select: vi.fn(() => ({
      single: builder.single,
      then: (resolve: (value: Response) => unknown, reject: (error: unknown) => unknown) =>
        answer().then(resolve, reject),
    })),
    insert: vi.fn(() => builder),
    single: vi.fn(answer),
  };
  const client = { from: vi.fn(() => builder) };
  return { client, builder, repository: createPointsRepository(() => client as never) };
}

const row = {
  id: EVENT_ID,
  child_id: LEA,
  category_id: CATEGORIES[0].id,
  points: CATEGORIES[0].points,
  given_by: PARENT,
  given_at: "2026-12-09T14:00:00.000Z",
};

describe("pointsRepository.listTotals", () => {
  it("reads each child's total from the database", async () => {
    const { client, builder, repository } = fakeClient(
      ok([
        { child_id: LEA, total: 30 },
        { child_id: TOM, total: 10 },
      ]),
    );
    expect(await repository.listTotals()).toEqual({ ok: true, value: { [LEA]: 30, [TOM]: 10 } });
    expect(client.from).toHaveBeenCalledWith("child_points");
    expect(builder.select).toHaveBeenCalledWith("child_id, total");
  });

  it("refuses totals that are not whole points", async () => {
    const { repository } = fakeClient(ok([{ child_id: LEA, total: -1 }]));
    expect(await repository.listTotals()).toEqual({ ok: false, reason: "unknown" });
  });

  it("tells a network failure from a server error", async () => {
    expect(await fakeClient(failed(0)).repository.listTotals()).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(failed(500)).repository.listTotals()).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeClient(new TypeError("offline")).repository.listTotals()).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("pointsRepository.givePoints", () => {
  it("sends the child, the category and its points from the game config, nothing else", async () => {
    const category = CATEGORIES[1];
    const { client, builder, repository } = fakeClient(
      ok({ ...row, category_id: category.id }, 201),
    );
    expect(await repository.givePoints(LEA, category.id)).toEqual({
      ok: true,
      value: {
        id: EVENT_ID,
        childId: LEA,
        categoryId: category.id,
        points: category.points,
        givenBy: PARENT,
        givenAt: row.given_at,
      },
    });
    expect(client.from).toHaveBeenCalledWith("point_events");
    expect(builder.insert).toHaveBeenCalledWith({
      child_id: LEA,
      category_id: category.id,
      points: category.points,
    });
    expect(builder.select).toHaveBeenCalledWith(
      "id, child_id, category_id, points, given_by, given_at",
    );
  });

  it("refuses a category the game does not know, without calling Supabase", async () => {
    const { client, repository } = fakeClient(ok(row, 201));
    expect(await repository.givePoints(LEA, "dishes" as never)).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(client.from).not.toHaveBeenCalled();
  });

  it("refuses an answer that is not a point given", async () => {
    const { repository } = fakeClient(ok({ ...row, points: 0 }, 201));
    expect(await repository.givePoints(LEA, CATEGORIES[0].id)).toEqual({
      ok: false,
      reason: "unknown",
    });
  });

  it("tells a network failure from a server error", async () => {
    const id = CATEGORIES[0].id;
    expect(await fakeClient(failed(0)).repository.givePoints(LEA, id)).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(failed(403)).repository.givePoints(LEA, id)).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeClient(new TypeError("offline")).repository.givePoints(LEA, id)).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("pointsRepository.watchPoints", () => {
  const FAMILY = "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b";

  function fakeRealtime() {
    let onChange: (() => void) | undefined;
    let onStatus: ((status: string) => void) | undefined;
    const channel = {
      on: vi.fn((_type: string, _filter: unknown, callback: () => void) => {
        onChange = callback;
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
      change: () => onChange?.(),
      status: (status: string) => onStatus?.(status),
      repository: createPointsRepository(() => client as never),
    };
  }

  it("listens to the family's point changes, and stops when asked", () => {
    const realtime = fakeRealtime();
    const listener = vi.fn();
    const stop = realtime.repository.watchPoints(FAMILY, listener);

    expect(realtime.client.channel).toHaveBeenCalledWith(`points:${FAMILY}`);
    expect(realtime.channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "*", schema: "public", table: "point_events", filter: `family_id=eq.${FAMILY}` },
      expect.any(Function),
    );
    realtime.change();
    expect(listener).toHaveBeenCalledTimes(1);

    stop();
    expect(realtime.client.removeChannel).toHaveBeenCalledWith(realtime.channel);
  });

  it("asks for a fresh read each time the connection is (re)established", () => {
    const realtime = fakeRealtime();
    const listener = vi.fn();
    realtime.repository.watchPoints(FAMILY, listener);

    realtime.status("SUBSCRIBED");
    realtime.status("CHANNEL_ERROR");
    realtime.status("TIMED_OUT");
    expect(listener).toHaveBeenCalledTimes(1);
    realtime.status("SUBSCRIBED");
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
