"use client";

import { useEffect, useState } from "react";

/** How often the time left is read again: it is told to the minute. */
export const NOW_TICK_MS = 10_000;

/** The current time, read again every few seconds, so a countdown moves on its own. */
export function useNow(): Date {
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
  return now;
}
