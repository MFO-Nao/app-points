import { describe, expect, it, vi } from "vitest";
import { createSleepsRepository } from "./sleepsRepository";

const LEA = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const FAMILY = "5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b";

type Response = { data: unknown; error: { message: string } | null; status: number };

const ok = (data: unknown, status = 200): Response => ({ data, error: null, status });
const failed = (status: number, message = "boom"): Response => ({
  data: null,
  error: { message },
  status,
});

/** A chainable fake of the few PostgREST builder calls the repository makes. */
function fakeClient(response: Response | Error) {
  const answer = async () => {
    if (response instanceof Error) throw response;
    return response;
  };
  const builder: Record<string, ReturnType<typeof vi.fn>> = {
    select: vi.fn(() => Object.assign(answer(), builder)),
    single: vi.fn(answer),
  };
  const client = { from: vi.fn(() => builder), rpc: vi.fn(() => builder) };
  return { client, builder, repository: createSleepsRepository(() => client as never) };
}

const row = { child_id: LEA, asleep: true, changed_at: "2026-12-17T20:00:00.000Z" };
const sleep = { childId: LEA, asleep: true, changedAt: row.changed_at };
const COLUMNS = "child_id, asleep, changed_at";

describe("sleepsRepository.listSleeps", () => {
  it("reads the sleeps of the family's children", async () => {
    const { client, builder, repository } = fakeClient(ok([row]));
    expect(await repository.listSleeps()).toEqual({ ok: true, value: [sleep] });
    expect(client.from).toHaveBeenCalledWith("sleeps");
    expect(builder.select).toHaveBeenCalledWith(COLUMNS);
  });

  it("treats data of another shape as unknown", async () => {
    const { repository } = fakeClient(ok([{ ...row, asleep: "yes" }]));
    expect(await repository.listSleeps()).toEqual({ ok: false, reason: "unknown" });
  });

  it("tells a request that never reached the server", async () => {
    expect(await fakeClient(new TypeError("offline")).repository.listSleeps()).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("sleepsRepository.setAsleep", () => {
  it("puts the child's creature to bed, or wakes it up, and returns its sleep", async () => {
    const { client, builder, repository } = fakeClient(ok(row));
    expect(await repository.setAsleep(LEA, true)).toEqual({ ok: true, value: sleep });
    expect(client.rpc).toHaveBeenCalledWith("set_asleep", { child: LEA, asleep: true });
    expect(builder.select).toHaveBeenCalledWith(COLUMNS);
  });

  it.each([
    ["child_gone", "gone"],
    ["boom", "unknown"],
  ])("tells the database's « %s » as « %s »", async (message, reason) => {
    expect(await fakeClient(failed(400, message)).repository.setAsleep(LEA, false)).toEqual({
      ok: false,
      reason,
    });
  });
});

describe("sleepsRepository.watchSleeps", () => {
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
      repository: createSleepsRepository(() => client as never),
    };
  }

  it("listens to the family's creatures going to bed and waking up, and stops when asked", () => {
    const realtime = fakeRealtime();
    const listener = vi.fn();
    const stop = realtime.repository.watchSleeps(FAMILY, listener);

    expect(realtime.client.channel).toHaveBeenCalledWith(`sleeps:${FAMILY}`);
    for (const event of ["INSERT", "UPDATE"])
      expect(realtime.channel.on).toHaveBeenCalledWith(
        "postgres_changes",
        { event, schema: "public", table: "sleeps", filter: `family_id=eq.${FAMILY}` },
        expect.any(Function),
      );
    realtime.change(0);
    realtime.change(1);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith("changed");
    stop();
    expect(realtime.client.removeChannel).toHaveBeenCalledWith(realtime.channel);
  });

  it("tells when the connection is (re)established, and only then", () => {
    const realtime = fakeRealtime();
    const listener = vi.fn();
    realtime.repository.watchSleeps(FAMILY, listener);
    realtime.status("CHANNEL_ERROR");
    expect(listener).not.toHaveBeenCalled();
    realtime.status("SUBSCRIBED");
    expect(listener).toHaveBeenCalledWith("reconnected");
  });
});
