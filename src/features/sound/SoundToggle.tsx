"use client";

import { useSyncExternalStore } from "react";
import { soundSetting } from "@/data/soundSetting";

/** The « Sons » switch of the settings, for this phone. */
export default function SoundToggle() {
  const on = useSyncExternalStore(soundSetting.subscribe, soundSetting.isOn, () => true);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => soundSetting.set(!on)}
      className="bg-surface flex min-h-14 w-full items-center justify-between gap-4 rounded-2xl px-4 text-left"
    >
      <span className="flex flex-col">
        <span className="font-bold">Sons</span>
        <span className="text-foreground/70 text-sm">Sur ce téléphone</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-foreground" : "bg-foreground/20"}`}
      >
        <span
          className={`bg-background absolute top-1 left-1 size-6 rounded-full transition-transform ${on ? "translate-x-6" : ""}`}
        />
      </span>
    </button>
  );
}
