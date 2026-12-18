import { describe, expect, it, vi } from "vitest";
import { MAX_ROUTINE_TASKS } from "@/config/game";
import { createRoutinesRepository, type RoutineDraft } from "./routinesRepository";

const LEA = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const ROUTINE_ID = "4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a";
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
  const thenable = {
    then: (resolve: (value: Response) => unknown, reject: (error: unknown) => unknown) =>
      answer().then(resolve, reject),
  };
  const builder: Record<string, ReturnType<typeof vi.fn>> = {
    select: vi.fn(() => ({ ...builder, ...thenable })),
    order: vi.fn(() => thenable),
    insert: vi.fn(() => builder),
    update: vi.fn(() => builder),
    single: vi.fn(answer),
    delete: vi.fn(() => builder),
    eq: vi.fn(() => ({ ...builder, ...thenable })),
  };
  const client = { from: vi.fn(() => builder) };
  return { client, builder, repository: createRoutinesRepository(() => client as never) };
}

const DRAFT: RoutineDraft = {
  name: "  Routine  du soir ",
  icon: "moon",
  tasks: [" Se laver  les dents", "Mettre son pyjama"],
  points: 10,
  days: 127,
  startsMinutes: 1140,
  endsMinutes: 1260,
};

const row = {
  id: ROUTINE_ID,
  child_id: LEA,
  name: "Routine du soir",
  icon: "moon",
  tasks: ["Se laver les dents", "Mettre son pyjama"],
  points: 10,
  days: 127,
  starts_minutes: 1140,
  ends_minutes: 1260,
  tasks_changed_at: "2026-12-18T10:00:00.000Z",
};

const routine = {
  id: ROUTINE_ID,
  childId: LEA,
  name: "Routine du soir",
  icon: "moon",
  tasks: ["Se laver les dents", "Mettre son pyjama"],
  points: 10,
  days: 127,
  startsMinutes: 1140,
  endsMinutes: 1260,
  tasksChangedAt: "2026-12-18T10:00:00.000Z",
};

const sentRow = {
  name: "Routine du soir",
  icon: "moon",
  tasks: ["Se laver les dents", "Mettre son pyjama"],
  points: 10,
  days: 127,
  starts_minutes: 1140,
  ends_minutes: 1260,
};

describe("routinesRepository.listRoutines", () => {
  it("reads the family's routines, the earliest first", async () => {
    const { client, builder, repository } = fakeClient(ok([row]));
    expect(await repository.listRoutines()).toEqual({ ok: true, value: [routine] });
    expect(client.from).toHaveBeenCalledWith("routines");
    expect(builder.order).toHaveBeenCalledWith("created_at", { ascending: true });
  });

  it("refuses rows of another shape, and tells a network failure", async () => {
    expect(await fakeClient(ok([{ ...row, icon: "rocket" }])).repository.listRoutines()).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeClient(new Error("offline")).repository.listRoutines()).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("routinesRepository.addRoutine", () => {
  it("sends the routine tidied up, for the child, and returns it", async () => {
    const { builder, repository } = fakeClient(ok(row));
    expect(await repository.addRoutine(LEA, DRAFT)).toEqual({ ok: true, value: routine });
    expect(builder.insert).toHaveBeenCalledWith({ child_id: LEA, ...sentRow });
  });

  it("sends nothing the game does not allow", async () => {
    const refused: Partial<RoutineDraft>[] = [
      { name: " " },
      { icon: "rocket" as never },
      { tasks: [] },
      { tasks: Array.from({ length: MAX_ROUTINE_TASKS + 1 }, () => "Dents") },
      { points: 0 },
      { days: 0 },
      { startsMinutes: 1260, endsMinutes: 1140 },
    ];
    for (const change of refused) {
      const { client, repository } = fakeClient(ok(row));
      expect(await repository.addRoutine(LEA, { ...DRAFT, ...change })).toEqual({
        ok: false,
        reason: "unknown",
      });
      expect(client.from).not.toHaveBeenCalled();
    }
  });

  it("tells when the child has too many routines", async () => {
    const { repository } = fakeClient(failed(400, "too_many_routines"));
    expect(await repository.addRoutine(LEA, DRAFT)).toEqual({ ok: false, reason: "too-many" });
  });
});

describe("routinesRepository.updateRoutine", () => {
  it("changes the routine and returns it", async () => {
    const { builder, repository } = fakeClient(ok([row]));
    expect(await repository.updateRoutine(ROUTINE_ID, DRAFT)).toEqual({
      ok: true,
      value: routine,
    });
    expect(builder.update).toHaveBeenCalledWith(sentRow);
    expect(builder.eq).toHaveBeenCalledWith("id", ROUTINE_ID);
  });

  it("tells a routine deleted on the other phone, and refuses what the game does not allow", async () => {
    expect(await fakeClient(ok([])).repository.updateRoutine(ROUTINE_ID, DRAFT)).toEqual({
      ok: false,
      reason: "gone",
    });
    expect(
      await fakeClient(ok([{ ...row, days: 0 }])).repository.updateRoutine(ROUTINE_ID, DRAFT),
    ).toEqual({ ok: false, reason: "unknown" });
    expect(
      await fakeClient(ok([row])).repository.updateRoutine(ROUTINE_ID, { ...DRAFT, name: "" }),
    ).toEqual({ ok: false, reason: "unknown" });
  });
});

describe("routinesRepository.deleteRoutine", () => {
  it("deletes the routine, even one already gone", async () => {
    const { builder, repository } = fakeClient(ok(null, 204));
    expect(await repository.deleteRoutine(ROUTINE_ID)).toEqual({ ok: true, value: undefined });
    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", ROUTINE_ID);
  });
});

describe("routinesRepository.watchRoutines", () => {
  it("listens to the family's routines added, changed and deleted, and stops when asked", () => {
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
    const repository = createRoutinesRepository(() => client as never);
    const listener = vi.fn();
    const stop = repository.watchRoutines(FAMILY, listener);

    expect(client.channel).toHaveBeenCalledWith(`routines:${FAMILY}`);
    for (const event of ["INSERT", "UPDATE"]) {
      expect(channel.on).toHaveBeenCalledWith(
        "postgres_changes",
        { event, schema: "public", table: "routines", filter: `family_id=eq.${FAMILY}` },
        expect.any(Function),
      );
    }
    expect(channel.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "routines" },
      expect.any(Function),
    );
    for (const listen of listeners) listen();
    expect(listener).toHaveBeenCalledTimes(3);
    onStatus?.("CHANNEL_ERROR");
    onStatus?.("SUBSCRIBED");
    expect(listener).toHaveBeenLastCalledWith("reconnected");
    stop();
    expect(client.removeChannel).toHaveBeenCalledWith(channel);
  });
});
