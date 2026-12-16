import { afterEach, describe, expect, it, vi } from "vitest";
import { observable, realClock } from "./observable";

afterEach(() => void vi.useRealTimers());

describe("realClock", () => {
  it("runs a timer after its delay, unless it is cleared", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const cleared = vi.fn();
    realClock.setTimeout(run, 100);
    realClock.clearTimeout(realClock.setTimeout(cleared, 100));
    vi.advanceTimersByTime(100);
    expect(run).toHaveBeenCalledOnce();
    expect(cleared).not.toHaveBeenCalled();
  });
});

describe("observable", () => {
  it("tells its listeners of each change, and only of a change", () => {
    const value = observable(1);
    const listener = vi.fn();
    const stop = value.subscribe(listener);
    value.set(2);
    value.set((current) => current + 1);
    value.set(3);
    expect(value.getState()).toBe(3);
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    value.set(4);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
