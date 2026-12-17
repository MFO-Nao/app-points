import { describe, expect, it, vi } from "vitest";
import { CARE_POINTS, MEAL_FULL_MINUTES } from "@/config/game";
import { createMealsRepository } from "./mealsRepository";

const LEA = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const MEAL_ID = "4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a";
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
  const answer = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  const builder: Record<string, ReturnType<typeof vi.fn>> = {
    select: vi.fn(() => builder),
    order: vi.fn(() => builder),
    limit: vi.fn(answer),
    single: vi.fn(answer),
  };
  const client = { from: vi.fn(() => builder), rpc: vi.fn(() => builder) };
  return { client, builder, repository: createMealsRepository(() => client as never) };
}

const row = { id: MEAL_ID, child_id: LEA, eaten_at: "2026-12-17T10:00:00.000Z", cleaned_at: null };
const meal = { id: MEAL_ID, childId: LEA, eatenAt: row.eaten_at, cleanedAt: null };
const COLUMNS = "id, child_id, eaten_at, cleaned_at";

describe("mealsRepository.listMeals", () => {
  it("reads the family's latest meals, the latest first", async () => {
    const { client, builder, repository } = fakeClient(ok([row]));
    expect(await repository.listMeals()).toEqual({ ok: true, value: [meal] });
    expect(client.from).toHaveBeenCalledWith("meals");
    expect(builder.select).toHaveBeenCalledWith(COLUMNS);
    expect(builder.order).toHaveBeenCalledWith("eaten_at", { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(100);
  });

  it("treats data of another shape as unknown", async () => {
    const { repository } = fakeClient(ok([{ ...row, eaten_at: 3 }]));
    expect(await repository.listMeals()).toEqual({ ok: false, reason: "unknown" });
  });

  it("tells a request that never reached the server", async () => {
    expect(await fakeClient(new TypeError("offline")).repository.listMeals()).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(failed(0)).repository.listMeals()).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("mealsRepository.feed", () => {
  it("feeds the child for the game's full duration, and returns the meal", async () => {
    const { client, builder, repository } = fakeClient(ok(row));
    expect(await repository.feed(LEA)).toEqual({ ok: true, value: meal });
    expect(client.rpc).toHaveBeenCalledWith("feed", {
      child: LEA,
      full_minutes: MEAL_FULL_MINUTES,
      care_points: CARE_POINTS,
    });
    expect(builder.select).toHaveBeenCalledWith(COLUMNS);
  });

  it.each([
    ["still_full", "full"],
    ["child_gone", "gone"],
    ["boom", "unknown"],
  ])("tells the database's « %s » as « %s »", async (message, reason) => {
    expect(await fakeClient(failed(400, message)).repository.feed(LEA)).toEqual({
      ok: false,
      reason,
    });
  });
});

describe("mealsRepository.cleanPoop", () => {
  it("cleans the poop of a meal, and returns the meal cleaned", async () => {
    const cleaned = { ...row, cleaned_at: "2026-12-17T13:00:00.000Z" };
    const { client, builder, repository } = fakeClient(ok(cleaned));
    expect(await repository.cleanPoop(MEAL_ID)).toEqual({
      ok: true,
      value: { ...meal, cleanedAt: cleaned.cleaned_at },
    });
    expect(client.rpc).toHaveBeenCalledWith("clean_poop", {
      meal: MEAL_ID,
      care_points: CARE_POINTS,
    });
    expect(builder.select).toHaveBeenCalledWith(COLUMNS);
  });

  it.each([
    ["poop_cleaned", "cleaned"],
    ["meal_gone", "gone"],
    ["boom", "unknown"],
  ])("tells the database's « %s » as « %s »", async (message, reason) => {
    expect(await fakeClient(failed(400, message)).repository.cleanPoop(MEAL_ID)).toEqual({
      ok: false,
      reason,
    });
  });
});

describe("mealsRepository.watchMeals", () => {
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
      repository: createMealsRepository(() => client as never),
    };
  }

  it("listens to the family's meals given and cleaned, and stops when asked", () => {
    const realtime = fakeRealtime();
    const listener = vi.fn();
    const stop = realtime.repository.watchMeals(FAMILY, listener);

    expect(realtime.client.channel).toHaveBeenCalledWith(`meals:${FAMILY}`);
    expect(realtime.channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "meals", filter: `family_id=eq.${FAMILY}` },
      expect.any(Function),
    );
    expect(realtime.channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "meals", filter: `family_id=eq.${FAMILY}` },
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
    realtime.repository.watchMeals(FAMILY, listener);
    realtime.status("CHANNEL_ERROR");
    expect(listener).not.toHaveBeenCalled();
    realtime.status("SUBSCRIBED");
    expect(listener).toHaveBeenCalledWith("reconnected");
  });
});
