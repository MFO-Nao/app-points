import type { AuthError, SupabaseClient } from "@supabase/supabase-js";
import { isEmail, isSixDigitCode, normalizeCode, normalizeEmail } from "@/domain/auth";
import { getSupabase } from "./supabaseClient";

/** Sign-in by e-mail and a 6-digit code (no password, no magic link). */

export type AuthState =
  | { status: "loading" }
  /** `accountDeleted`: signed out because the parent has just deleted their account. */
  | { status: "signed-out"; accountDeleted?: true }
  | { status: "signed-in"; email: string }
  /** Supabase is not configured (missing environment variables). */
  | { status: "unavailable" };

/** What can go wrong, in terms the screen can explain. */
export type AuthFailure = "invalid-email" | "invalid-code" | "rate-limited" | "network" | "unknown";

export type AuthResult = { ok: true } | { ok: false; reason: AuthFailure };

type AuthClient = Pick<
  SupabaseClient["auth"],
  "signInWithOtp" | "verifyOtp" | "signOut" | "onAuthStateChange"
>;

export type AuthRepository = {
  sendCode(email: string): Promise<AuthResult>;
  verifyCode(email: string, code: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  /** Forgets the session on this phone, once the parent's account no longer exists. */
  leaveDeletedAccount(): Promise<void>;
  /** Current state; the same object until it changes. */
  getState(): AuthState;
  /** Calls the listener after each change; returns a function that stops listening. */
  subscribe(listener: () => void): () => void;
};

const LOADING: AuthState = { status: "loading" };
const SIGNED_OUT: AuthState = { status: "signed-out" };
const ACCOUNT_DELETED: AuthState = { status: "signed-out", accountDeleted: true };
const UNAVAILABLE: AuthState = { status: "unavailable" };

function failureOf(error: AuthError): AuthFailure {
  if (error.status === 429 || error.code?.includes("rate_limit")) return "rate-limited";
  if (error.code === "otp_expired" || error.status === 401 || error.status === 403) {
    return "invalid-code";
  }
  // auth-js reports server errors (5xx) as retryable too; only status 0 means no network.
  if (!error.status) return "network";
  return "unknown";
}

/** `auth` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createAuthRepository(auth: () => AuthClient): AuthRepository {
  let state: AuthState = LOADING;
  let started = false;
  const listeners = new Set<() => void>();

  function setState(next: AuthState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function start() {
    if (started) return;
    started = true;
    let client: AuthClient;
    try {
      client = auth();
    } catch {
      // Missing configuration: say so instead of crashing the page.
      return setState(UNAVAILABLE);
    }
    // Fires once with the stored session (INITIAL_SESSION), then on every sign-in, refresh or sign-out.
    client.onAuthStateChange((_event, session) => {
      const email = session?.user.email;
      if (!session) {
        // Already signed out: keep the reason why.
        if (state.status !== "signed-out") setState(SIGNED_OUT);
      } else if (state.status !== "signed-in" || state.email !== email) {
        setState({ status: "signed-in", email: email ?? "" });
      }
    });
  }

  async function sendCode(email: string): Promise<AuthResult> {
    if (!isEmail(email)) return { ok: false, reason: "invalid-email" };
    try {
      const { error } = await auth().signInWithOtp({
        email: normalizeEmail(email),
        options: { shouldCreateUser: true },
      });
      return error ? { ok: false, reason: failureOf(error) } : { ok: true };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  async function verifyCode(email: string, code: string): Promise<AuthResult> {
    if (!isEmail(email)) return { ok: false, reason: "invalid-email" };
    if (!isSixDigitCode(code)) return { ok: false, reason: "invalid-code" };
    try {
      const { error } = await auth().verifyOtp({
        email: normalizeEmail(email),
        token: normalizeCode(code),
        type: "email",
      });
      return error ? { ok: false, reason: failureOf(error) } : { ok: true };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  async function signOut() {
    try {
      await auth().signOut();
    } catch {
      // Signed out locally even if the network call fails.
    }
    setState(SIGNED_OUT);
  }

  async function leaveDeletedAccount() {
    setState(ACCOUNT_DELETED);
    try {
      // "local" forgets the session before any network call: the server no longer knows it.
      await auth().signOut({ scope: "local" });
    } catch {
      // The session is already forgotten.
    }
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    start();
    return () => {
      listeners.delete(listener);
    };
  }

  return { sendCode, verifyCode, signOut, leaveDeletedAccount, getState: () => state, subscribe };
}

/** Shared repository for the app. */
export const authRepository = createAuthRepository(() => getSupabase().auth);
