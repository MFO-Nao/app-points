import { browserStorage } from "./legacyLocalPoints";

/**
 * Whether the app plays sounds, chosen in the settings. Kept on the phone: each parent chooses
 * for their own phone. On by default.
 */

export const SOUND_SETTING_KEY = "eclo.sounds.v1";

type SettingStorage = Pick<Storage, "getItem" | "setItem">;

export type SoundSetting = {
  isOn(): boolean;
  set(on: boolean): void;
  /** For useSyncExternalStore: calls `listener` when the setting changes. */
  subscribe(listener: () => void): () => void;
};

export function createSoundSetting(storage: () => SettingStorage | null): SoundSetting {
  const listeners = new Set<() => void>();
  // Kept in memory too, so the choice holds for this visit even if storage is blocked.
  let current: boolean | null = null;

  function isOn(): boolean {
    if (current !== null) return current;
    try {
      current = storage()?.getItem(SOUND_SETTING_KEY) !== "off";
    } catch {
      current = true;
    }
    return current;
  }

  function set(on: boolean) {
    current = on;
    try {
      storage()?.setItem(SOUND_SETTING_KEY, on ? "on" : "off");
    } catch {
      // Storage blocked: the choice lasts until the app is closed.
    }
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { isOn, set, subscribe };
}

/** Shared setting for the app. */
export const soundSetting = createSoundSetting(browserStorage);
