import { describe, expect, it, vi } from "vitest";
import { createSoundSetting, SOUND_SETTING_KEY } from "./soundSetting";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void values.set(key, value)),
  };
}

describe("soundSetting", () => {
  it("is on by default, and remembers a choice on the phone", () => {
    const storage = memoryStorage();
    const setting = createSoundSetting(() => storage);
    expect(setting.isOn()).toBe(true);
    setting.set(false);
    expect(setting.isOn()).toBe(false);
    expect(storage.setItem).toHaveBeenCalledWith(SOUND_SETTING_KEY, "off");
    expect(createSoundSetting(() => storage).isOn()).toBe(false);
    setting.set(true);
    expect(createSoundSetting(() => storage).isOn()).toBe(true);
  });

  it("tells listeners when the setting changes, until they stop listening", () => {
    const setting = createSoundSetting(() => memoryStorage());
    const listener = vi.fn();
    const stop = setting.subscribe(listener);
    setting.set(false);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    setting.set(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("works without storage, or with a storage that refuses", () => {
    expect(createSoundSetting(() => null).isOn()).toBe(true);
    const refusing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const setting = createSoundSetting(() => refusing);
    expect(setting.isOn()).toBe(true);
    setting.set(false);
    expect(setting.isOn()).toBe(false);
  });
});
