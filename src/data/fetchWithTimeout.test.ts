import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithTimeout } from "./fetchWithTimeout";

/** A fetch that never answers, and rejects like a browser when its signal aborts. */
function stalledFetch() {
  return vi.fn(
    (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        if (init?.signal?.aborted) return reject(init.signal.reason);
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      }),
  );
}

describe("fetchWithTimeout", () => {
  afterEach(() => vi.useRealTimers());

  it("passes the request through and returns the answer", async () => {
    const response = new Response("ok");
    const base = vi.fn(async () => response);
    const result = await fetchWithTimeout(1000, () => base)("https://example.test", {
      method: "POST",
    });
    expect(result).toBe(response);
    expect(base).toHaveBeenCalledWith(
      "https://example.test",
      expect.objectContaining({ method: "POST", signal: expect.any(AbortSignal) }),
    );
  });

  it("gives up a stalled request with an AbortError", async () => {
    vi.useFakeTimers();
    const request = fetchWithTimeout(1000, stalledFetch)("https://example.test");
    const outcome = expect(request).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(1000);
    await outcome;
  });

  it("still lets the caller cancel the request", async () => {
    const caller = new AbortController();
    const request = fetchWithTimeout(60_000, stalledFetch)("https://example.test", {
      signal: caller.signal,
    });
    caller.abort(new DOMException("stop", "AbortError"));
    await expect(request).rejects.toMatchObject({ message: "stop" });
  });

  it("cancels at once when the caller's signal is already aborted", async () => {
    const caller = new AbortController();
    caller.abort(new DOMException("stop", "AbortError"));
    const request = fetchWithTimeout(60_000, stalledFetch)("https://example.test", {
      signal: caller.signal,
    });
    await expect(request).rejects.toMatchObject({ message: "stop" });
  });

  it("uses the browser fetch by default", async () => {
    const response = new Response("ok");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => response),
    );
    await expect(fetchWithTimeout()("https://example.test")).resolves.toBe(response);
    vi.unstubAllGlobals();
  });
});
