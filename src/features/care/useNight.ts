"use client";

import { useEffect } from "react";
import { theme } from "@/config/theme";

/**
 * While `on`, the screen is in night mode (US-41): the colours turn to the night's (globals.css,
 * :root[data-night]) and so does the iPhone's status bar. Back to day when off or left.
 */
export function useNight(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    root.dataset.night = "";
    meta?.setAttribute("content", theme.night.background);
    return () => {
      delete root.dataset.night;
      meta?.setAttribute("content", theme.background);
    };
  }, [on]);
}
