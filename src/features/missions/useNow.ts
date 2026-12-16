"use client";

import { useEffect, useState } from "react";

/** How often the time left is read again: it is told to the minute. */
export const NOW_TICK_MS = 10_000;

/** A little after an end, so the end has surely passed when the time is read. */
const AFTER_END_MS = 50;

/**
 * The current time, read again every few seconds, so a countdown moves on its own, and right after
 * each of `ends` (missions' ends, in ms), so every phone shows a mission over at the same moment.
 */
export function useNow(ends: readonly number[] = []): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), NOW_TICK_MS);
    // Timers stop while the app is in the background: catch up as soon as it is back.
    const onVisible = () => {
      if (document.visibilityState === "visible") setNow(new Date());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  const from = now.getTime();
  const next = Math.min(...ends.filter((end) => end > from));
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(() => setNow(new Date()), next - from + AFTER_END_MS);
    return () => clearTimeout(timer);
  }, [next, from]);
  return now;
}
