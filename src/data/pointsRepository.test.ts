import { describe, expect, it, vi } from "vitest";
import { MAX_POINTS_PER_GIFT } from "@/config/game";
import { createPointsRepository, HISTORY_PAGE_SIZE } from "./pointsRepository";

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

const GIFT = { points: 1, reason: "A mis la table" };

const row = {
  id: EVENT_ID,
  child_id: LEA,
  category_id: "free",
  reason: GIFT.reason,
  points: GIFT.points,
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
  it("sends the child, the points and the reason without useless spaces, nothing else", async () => {
    const { client, builder, repository } = fakeClient(ok(row, 201));
    expect(await repository.givePoints(LEA, { ...GIFT, reason: "  A mis  la table " })).toEqual({
      ok: true,
      value: {
        id: EVENT_ID,
        childId: LEA,
        categoryId: "free",
        reason: GIFT.reason,
        points: GIFT.points,
        givenBy: PARENT,
        givenAt: row.given_at,
      },
    });
    expect(client.from).toHaveBeenCalledWith("point_events");
    expect(builder.insert).toHaveBeenCalledWith({
      child_id: LEA,
      points: GIFT.points,
      reason: GIFT.reason,
    });
    expect(builder.select).toHaveBeenCalledWith(
      "id, child_id, category_id, reason, points, given_by, given_at",
    );
  });

  it.each([
    ["no points", { ...GIFT, points: 0 }],
    ["fewer than no points", { ...GIFT, points: -1 }],
    ["part of a point", { ...GIFT, points: 0.5 }],
    ["too many points", { ...GIFT, points: MAX_POINTS_PER_GIFT + 1 }],
    ["no reason", { ...GIFT, reason: "  " }],
  ])("refuses %s, without calling Supabase", async (_, gift) => {
    const { client, repository } = fakeClient(ok(row, 201));
    expect(await repository.givePoints(LEA, gift)).toEqual({ ok: false, reason: "unknown" });
    expect(client.from).not.toHaveBeenCalled();
  });

  it("refuses an answer that is not a point given", async () => {
    const { repository } = fakeClient(ok({ ...row, points: 0 }, 201));
    expect(await repository.givePoints(LEA, GIFT)).toEqual({
      ok: false,
      reason: "unknown",
    });
  });

  it("tells a network failure from a server error", async () => {
    expect(await fakeClient(failed(0)).repository.givePoints(LEA, GIFT)).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(failed(403)).repository.givePoints(LEA, GIFT)).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeClient(new TypeError("offline")).repository.givePoints(LEA, GIFT)).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("pointsRepository.watchPoints", () => {
  const FAMILY = "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b";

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
      /** Fires the listener registered in position `index` (0: new points, 1: undone points). */
      change: (index: number) => listeners[index]?.(),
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
      {
        event: "INSERT",
        schema: "public",
        table: "point_events",
        filter: `family_id=eq.${FAMILY}`,
      },
      expect.any(Function),
    );
    // Undone points cannot be filtered by family: they are heard unfiltered, and only cause a read.
    expect(realtime.channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "point_events" },
      expect.any(Function),
    );
    realtime.change(0);
    realtime.change(1);
    expect(listener.mock.calls).toEqual([["given"], ["removed"]]);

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
    expect(listener.mock.calls).toEqual([["reconnected"], ["reconnected"]]);
  });
});

describe("pointsRepository.listHistory and undoPoint", () => {
  const OTHER = "6f7a8b9c-0d1e-4f2a-8b3c-4d5e6f7a8b9c";

  /** A chainable fake of the query builder for reads and deletes, with a signed-in parent. */
  function fakeHistoryClient(response: Response | Error, me: string | null = PARENT) {
    const answer = vi.fn(async () => {
      if (response instanceof Error) throw response;
      return response;
    });
    const builder = {
      select: vi.fn(() => builder),
      eq: vi.fn(() => builder),
      order: vi.fn(() => builder),
      delete: vi.fn(() => builder),
      range: vi.fn(answer),
      then: (resolve: (value: Response) => unknown, reject: (error: unknown) => unknown) =>
        answer().then(resolve, reject),
    };
    const client = {
      from: vi.fn(() => builder),
      auth: {
        getSession: vi.fn(async () => ({
          data: { session: me ? { user: { id: me } } : null },
        })),
      },
    };
    return { client, builder, repository: createPointsRepository(() => client as never) };
  }

  const event = (id: string, givenBy: string | null) => ({ ...row, id, given_by: givenBy });
  const ids = (count: number) =>
    Array.from(
      { length: count },
      (_, index) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    );

  it("lists a child's points newest first, telling who gave each one", async () => {
    const [mine, theirs, unknown] = ids(3);
    const { client, builder, repository } = fakeHistoryClient(
      ok([event(mine, PARENT), event(theirs, OTHER), event(unknown, null)]),
    );
    const result = await repository.listHistory(LEA, 0);
    expect(result).toEqual({
      ok: true,
      value: {
        hasMore: false,
        entries: [
          expect.objectContaining({ id: mine, by: "me", points: row.points }),
          expect.objectContaining({ id: theirs, by: "other" }),
          expect.objectContaining({ id: unknown, by: "unknown" }),
        ],
      },
    });
    expect(client.from).toHaveBeenCalledWith("point_events");
    expect(builder.eq).toHaveBeenCalledWith("child_id", LEA);
    expect(builder.order).toHaveBeenNthCalledWith(1, "given_at", { ascending: false });
    expect(builder.range).toHaveBeenCalledWith(0, HISTORY_PAGE_SIZE);
  });

  it("reads one row more than a page to know whether older points remain", async () => {
    const rows = ids(HISTORY_PAGE_SIZE + 1).map((id) => event(id, OTHER));
    const { builder, repository } = fakeHistoryClient(ok(rows), null);
    const result = await repository.listHistory(LEA, 2);
    expect(result.ok && result.value.entries).toHaveLength(HISTORY_PAGE_SIZE);
    expect(result.ok && result.value.hasMore).toBe(true);
    expect(result.ok && result.value.entries[0].by).toBe("other");
    expect(builder.range).toHaveBeenCalledWith(2 * HISTORY_PAGE_SIZE, 3 * HISTORY_PAGE_SIZE);
  });

  it("refuses a history that does not look like points, and tells failures apart", async () => {
    expect(await fakeHistoryClient(ok([{ id: "nope" }])).repository.listHistory(LEA, 0)).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeHistoryClient(failed(0)).repository.listHistory(LEA, 0)).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeHistoryClient(failed(500)).repository.listHistory(LEA, 0)).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(
      await fakeHistoryClient(new TypeError("offline")).repository.listHistory(LEA, 0),
    ).toEqual({ ok: false, reason: "network" });
  });

  it("undoes a point by its id", async () => {
    const { builder, repository } = fakeHistoryClient(ok([{ id: EVENT_ID }]));
    expect(await repository.undoPoint(EVENT_ID)).toEqual({ ok: true, value: undefined });
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", EVENT_ID);
    expect(builder.select).toHaveBeenCalledWith("id");
  });

  it("says it is too late when the database deletes nothing", async () => {
    expect(await fakeHistoryClient(ok([])).repository.undoPoint(EVENT_ID)).toEqual({
      ok: false,
      reason: "too-late",
    });
    expect(await fakeHistoryClient(ok(null)).repository.undoPoint(EVENT_ID)).toEqual({
      ok: false,
      reason: "too-late",
    });
  });

  it("tells a network failure from a server error when undoing", async () => {
    expect(await fakeHistoryClient(failed(0)).repository.undoPoint(EVENT_ID)).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeHistoryClient(failed(500)).repository.undoPoint(EVENT_ID)).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(
      await fakeHistoryClient(new TypeError("offline")).repository.undoPoint(EVENT_ID),
    ).toEqual({ ok: false, reason: "network" });
  });
});
