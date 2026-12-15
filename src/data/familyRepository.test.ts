import { describe, expect, it, vi } from "vitest";
import { createFamilyRepository } from "./familyRepository";

const FAMILY_ID = "6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f";

type Response = { data: unknown; error: { message: string } | null; status: number };

const ok = (data: unknown): Response => ({ data, error: null, status: 200 });
const failed = (message: string, status = 400): Response => ({
  data: null,
  error: { message },
  status,
});
const row = (count: number, code = "ABC234") => ({
  id: FAMILY_ID,
  code,
  family_members: [{ count }],
});

function fakeClient(
  family: Response | (() => Promise<Response>),
  rpc: Response = ok({ id: FAMILY_ID, code: "ABC234" }),
) {
  const maybeSingle = vi.fn(typeof family === "function" ? family : async () => family);
  const select = vi.fn(() => ({ maybeSingle }));
  const client = {
    from: vi.fn(() => ({ select })),
    rpc: vi.fn(async () => rpc),
  };
  return { client, select, repository: createFamilyRepository(() => client as never) };
}

describe("familyRepository.loadMyFamily", () => {
  it("returns the caller's family with its number of parents", async () => {
    const { client, select, repository } = fakeClient(ok(row(2)));
    expect(await repository.loadMyFamily()).toEqual({
      ok: true,
      value: { id: FAMILY_ID, code: "ABC234", parentCount: 2 },
    });
    expect(client.from).toHaveBeenCalledWith("families");
    expect(select).toHaveBeenCalledWith("id, code, family_members(count)");
  });

  it("returns null when the parent has no family yet", async () => {
    const { repository } = fakeClient(ok(null));
    expect(await repository.loadMyFamily()).toEqual({ ok: true, value: null });
  });

  it("counts no parent when the members list comes back empty", async () => {
    const { repository } = fakeClient(ok({ ...row(0), family_members: [] }));
    expect(await repository.loadMyFamily()).toMatchObject({ ok: true, value: { parentCount: 0 } });
  });

  it("refuses data that does not look like a family", async () => {
    const { repository } = fakeClient(ok(row(1, "not a code")));
    expect(await repository.loadMyFamily()).toEqual({ ok: false, reason: "unknown" });
  });

  it("tells a network failure from a server error", async () => {
    expect(await fakeClient(failed("Failed to fetch", 0)).repository.loadMyFamily()).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(failed("boom", 500)).repository.loadMyFamily()).toEqual({
      ok: false,
      reason: "unknown",
    });
    const thrown = fakeClient(() => Promise.reject(new TypeError("offline")));
    expect(await thrown.repository.loadMyFamily()).toEqual({ ok: false, reason: "network" });
  });
});

describe("familyRepository.createFamily", () => {
  it("creates the family, then reads it back", async () => {
    const { client, repository } = fakeClient(ok(row(1)));
    expect(await repository.createFamily()).toEqual({
      ok: true,
      value: { id: FAMILY_ID, code: "ABC234", parentCount: 1 },
    });
    expect(client.rpc).toHaveBeenCalledWith("create_family", undefined);
  });

  it("explains a parent who already has a family", async () => {
    const { repository } = fakeClient(ok(row(1)), failed("already_in_family"));
    expect(await repository.createFamily()).toEqual({ ok: false, reason: "already-in-family" });
  });

  it("fails when the new family cannot be read back", async () => {
    expect(await fakeClient(ok(null)).repository.createFamily()).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeClient(failed("Failed to fetch", 0)).repository.createFamily()).toEqual({
      ok: false,
      reason: "network",
    });
  });

  it("treats a thrown error as a network failure", async () => {
    const { client, repository } = fakeClient(ok(row(1)));
    client.rpc.mockRejectedValueOnce(new TypeError("offline"));
    expect(await repository.createFamily()).toEqual({ ok: false, reason: "network" });
  });
});

describe("familyRepository.joinFamily", () => {
  it("joins with the normalized code", async () => {
    const { client, repository } = fakeClient(ok(row(2)));
    expect(await repository.joinFamily(" abc 234 ")).toEqual({
      ok: true,
      value: { id: FAMILY_ID, code: "ABC234", parentCount: 2 },
    });
    expect(client.rpc).toHaveBeenCalledWith("join_family", { family_code: "ABC234" });
  });

  it("refuses a badly formed code without calling Supabase", async () => {
    const { client, repository } = fakeClient(ok(row(2)));
    expect(await repository.joinFamily("ABC")).toEqual({ ok: false, reason: "invalid-code" });
    expect(client.rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["family_not_found", "not-found"],
    ["family_full", "full"],
    ["already_in_family", "already-in-family"],
    ["too_many_attempts", "too-many-attempts"],
  ])("explains %s", async (message, reason) => {
    const { repository } = fakeClient(ok(row(2)), failed(message));
    expect(await repository.joinFamily("ABC234")).toEqual({ ok: false, reason });
  });

  it.each([null, { id: null, code: null, created_at: null }])(
    "reports an unknown code when join_family answers no family (%o)",
    async (answer) => {
      // Since US-29, join_family answers an unknown code with no family instead of raising. The
      // parent may already have a family: the code is still unknown.
      const { repository } = fakeClient(ok(row(1)), ok(answer));
      expect(await repository.joinFamily("ABC234")).toEqual({ ok: false, reason: "not-found" });
    },
  );
});
