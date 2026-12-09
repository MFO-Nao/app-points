/** How long a Supabase request may take before it is given up as a network failure. */
export const REQUEST_TIMEOUT_MS = 15_000;

/**
 * `fetch` that gives up after `timeoutMs`. Browsers never time out a stalled request on their own:
 * a stuck session refresh would otherwise hold every later Supabase call forever.
 * The caller's own signal still cancels the request.
 */
export function fetchWithTimeout(
  timeoutMs: number = REQUEST_TIMEOUT_MS,
  base: () => typeof fetch = () => globalThis.fetch,
): typeof fetch {
  return async (input, init) => {
    const controller = new AbortController();
    const outer = init?.signal;
    const cancel = () => controller.abort(outer?.reason);
    if (outer?.aborted) cancel();
    else outer?.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(
      () => controller.abort(new DOMException("Request timed out", "AbortError")),
      timeoutMs,
    );
    try {
      return await base()(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener("abort", cancel);
    }
  };
}
