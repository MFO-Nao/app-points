import type { z } from "./zod";

/** What a repository answers: a value, or why it could not, in terms the screen can explain. */
export type Result<T, F extends string = DataFailure> =
  { ok: true; value: T } | { ok: false; reason: F };

/** How any request can fail: it never reached the server, or the server could not answer. */
export type DataFailure = "network" | "unknown";

export function ok<T>(value: T): { ok: true; value: T } {
  return { ok: true, value };
}

export function fail<F extends string>(reason: F): { ok: false; reason: F } {
  return { ok: false, reason };
}

/** What postgrest-js answers, instead of throwing. */
type Response<D> = { data: D; error: { message: string } | null; status: number };

/**
 * Sends a request to the database and reads its answer with `read`. A request that never reached
 * the server is a network failure; the messages the SQL functions raise become the failures listed
 * in `raised`; any other error is unknown.
 */
export async function request<D, T, F extends string = never>(
  send: () => PromiseLike<Response<D>>,
  read: (data: D) => Result<T, F | DataFailure>,
  raised: Readonly<Record<string, F>> = {},
): Promise<Result<T, F | DataFailure>> {
  let response: Response<D>;
  try {
    response = await send();
  } catch {
    // fetchWithTimeout gives up, or the browser cannot reach the server.
    return fail("network");
  }
  const { data, error, status } = response;
  if (!error) return read(data);
  if (Object.hasOwn(raised, error.message)) return fail(raised[error.message]);
  // postgrest-js answers status 0 when the request never reached the server.
  return fail(status === 0 ? "network" : "unknown");
}

/** The data, checked with `schema`: data of another shape is an unknown failure. */
export function parse<T>(schema: z.ZodType<T>, data: unknown): Result<T> {
  const result = schema.safeParse(data);
  return result.success ? ok(result.data) : fail("unknown");
}

/**
 * Messages the SQL functions raise that no repository translates: guards against calls the app
 * never makes (signed out, or without a family). The screen shows them as an unknown failure.
 */
export const GUARD_MESSAGES = ["not_authenticated", "no_family"] as const;
