import { describe, expect, it, vi } from "vitest";
import { createAccountRepository } from "./accountRepository";

function fakeClient(answer: { error: { message: string } | null; status: number } | Error) {
  const rpc = vi.fn(async () => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { rpc, repository: createAccountRepository(() => ({ rpc }) as never) };
}

describe("accountRepository.deleteAccount", () => {
  it("asks the database to delete the caller's account, without naming it", async () => {
    const { rpc, repository } = fakeClient({ error: null, status: 204 });
    expect(await repository.deleteAccount()).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("delete_account");
  });
});

describe("accountRepository.resetFamily", () => {
  it("asks the database to erase the caller's family, without naming it", async () => {
    const { rpc, repository } = fakeClient({ error: null, status: 204 });
    expect(await repository.resetFamily()).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("reset_family");
  });

  it("tells a network failure from a server error", async () => {
    const error = { message: "boom" };
    for (const [answer, reason] of [
      [{ error, status: 0 }, "network"],
      [{ error, status: 500 }, "unknown"],
      [new TypeError("offline"), "network"],
    ] as const) {
      expect(await fakeClient(answer).repository.resetFamily()).toEqual({ ok: false, reason });
    }
  });
});
