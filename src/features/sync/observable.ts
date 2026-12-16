/** Timers, given to the stores so that tests can move time forward by hand. */
export type Clock = {
  setTimeout(run: () => void, delay: number): unknown;
  clearTimeout(timer: unknown): void;
};

export const realClock: Clock = {
  setTimeout: (run, delay) => setTimeout(run, delay),
  clearTimeout: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
};

/** A value that changes over time, read by React with useSyncExternalStore. */
export type Observable<S> = {
  getState(): S;
  /** Calls the listener after each change; returns a function that stops listening. */
  subscribe(listener: () => void): () => void;
};

/** Holds a state and tells the listeners when it changes. */
export function observable<S>(initial: S) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set(next: S | ((current: S) => S)) {
      const value = typeof next === "function" ? (next as (current: S) => S)(state) : next;
      if (value === state) return;
      state = value;
      listeners.forEach((listener) => listener());
    },
  };
}
