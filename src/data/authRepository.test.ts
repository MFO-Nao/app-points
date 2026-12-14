import { AuthApiError, AuthRetryableFetchError, type Session } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createAuthRepository } from "./authRepository";

type Listener = (event: string, session: Session | null) => void;

function fakeAuth() {
  let listener: Listener = () => {};
  const auth = {
    signInWithOtp: vi.fn().mockResolvedValue({ data: {}, error: null }),
    verifyOtp: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    onAuthStateChange: vi.fn((callback: Listener) => {
      listener = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
  };
  const emit = (session: Session | null) => listener("EVENT", session);
  return { auth, emit, repository: createAuthRepository(() => auth as never) };
}

const session = (email?: string) => ({ user: { email } }) as Session;

describe("authRepository", () => {
  it("sends a code to the normalized e-mail, creating the account if needed", async () => {
    const { auth, repository } = fakeAuth();
    await expect(repository.sendCode(" Parent@Example.com ")).resolves.toEqual({ ok: true });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: "parent@example.com",
      options: { shouldCreateUser: true },
    });
  });

  it("verifies the code as an e-mail OTP", async () => {
    const { auth, repository } = fakeAuth();
    await expect(repository.verifyCode("parent@example.com", "123 456")).resolves.toEqual({
      ok: true,
    });
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: "parent@example.com",
      token: "123456",
      type: "email",
    });
  });

  it("refuses a bad e-mail or code without calling Supabase", async () => {
    const { auth, repository } = fakeAuth();
    expect(await repository.sendCode("parent")).toEqual({ ok: false, reason: "invalid-email" });
    expect(await repository.verifyCode("parent", "123456")).toEqual({
      ok: false,
      reason: "invalid-email",
    });
    expect(await repository.verifyCode("parent@example.com", "12")).toEqual({
      ok: false,
      reason: "invalid-code",
    });
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });

  it.each([
    ["a wrong or expired code", new AuthApiError("expired", 403, "otp_expired"), "invalid-code"],
    [
      "too many requests",
      new AuthApiError("slow down", 429, "over_email_send_rate_limit"),
      "rate-limited",
    ],
    ["a network failure", new AuthRetryableFetchError("offline", 0), "network"],
    ["a server error", new AuthRetryableFetchError("smtp failed", 500), "unknown"],
    ["any other error", new AuthApiError("boom", 500, "unexpected_failure"), "unknown"],
  ])("explains %s", async (_, error, reason) => {
    const { auth, repository } = fakeAuth();
    auth.verifyOtp.mockResolvedValue({ data: {}, error });
    auth.signInWithOtp.mockResolvedValue({ data: {}, error });
    expect(await repository.verifyCode("parent@example.com", "123456")).toEqual({
      ok: false,
      reason,
    });
    expect(await repository.sendCode("parent@example.com")).toEqual({ ok: false, reason });
  });

  it("treats a thrown error as a network failure", async () => {
    const { auth, repository } = fakeAuth();
    auth.signInWithOtp.mockRejectedValue(new Error("offline"));
    auth.verifyOtp.mockRejectedValue(new Error("offline"));
    expect(await repository.sendCode("parent@example.com")).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await repository.verifyCode("parent@example.com", "123456")).toEqual({
      ok: false,
      reason: "network",
    });
  });

  it("follows the session once someone listens, and keeps the same state object", () => {
    const { auth, emit, repository } = fakeAuth();
    expect(repository.getState()).toEqual({ status: "loading" });
    expect(auth.onAuthStateChange).not.toHaveBeenCalled();

    const listener = vi.fn();
    const unsubscribe = repository.subscribe(listener);
    repository.subscribe(() => {});
    expect(auth.onAuthStateChange).toHaveBeenCalledTimes(1);

    emit(session("parent@example.com"));
    const signedIn = repository.getState();
    expect(signedIn).toEqual({ status: "signed-in", email: "parent@example.com" });
    emit(session("parent@example.com"));
    expect(repository.getState()).toBe(signedIn);
    emit(session());
    expect(repository.getState()).toEqual({ status: "signed-in", email: "" });

    emit(null);
    expect(repository.getState()).toEqual({ status: "signed-out" });
    unsubscribe();
    emit(session("parent@example.com"));
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("reports Supabase as unavailable when it is not configured", () => {
    const repository = createAuthRepository(() => {
      throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing");
    });
    const listener = vi.fn();
    repository.subscribe(listener);
    expect(repository.getState()).toEqual({ status: "unavailable" });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("forgets a deleted account on this phone, and remembers why until the next sign-in", async () => {
    const { auth, emit, repository } = fakeAuth();
    repository.subscribe(() => {});
    emit(session("parent@example.com"));
    auth.signOut.mockImplementation(async () => {
      emit(null);
      throw new Error("user not found");
    });
    await repository.leaveDeletedAccount();
    expect(auth.signOut).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
    expect(repository.getState()).toEqual({ status: "signed-out", accountDeleted: true });

    emit(session("parent@example.com"));
    emit(null);
    expect(repository.getState()).toEqual({ status: "signed-out" });
  });

  it("signs out locally even when the network call fails", async () => {
    const { auth, emit, repository } = fakeAuth();
    repository.subscribe(() => {});
    emit(session("parent@example.com"));
    auth.signOut.mockRejectedValue(new Error("offline"));
    await repository.signOut();
    expect(repository.getState()).toEqual({ status: "signed-out" });
  });
});
