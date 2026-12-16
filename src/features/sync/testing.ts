import type { Clock } from "./observable";

/** A clock whose time only moves when the test says so. */
export function fakeClock() {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; run: () => void }>();
  const clock: Clock = {
    setTimeout(run, delay) {
      const id = next++;
      timers.set(id, { at: now + delay, run });
      return id;
    },
    clearTimeout(timer) {
      timers.delete(timer as number);
    },
  };
  return {
    clock,
    /** Moves time forward, running each timer that comes due, in order. */
    async advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].run();
        await settle();
      }
      now = end;
      await settle();
    },
    pending: () => timers.size,
  };
}

/** Lets every promise already resolved run its callbacks. */
export async function settle() {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

/** A promise the test resolves when it wants: an answer still on its way. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
