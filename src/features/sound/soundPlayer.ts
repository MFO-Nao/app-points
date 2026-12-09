import { soundSetting } from "@/data/soundSetting";
import { SOUNDS, type SoundName } from "./sounds";

/**
 * Plays the app's sounds with the Web Audio API, unless they are turned off in the settings.
 * Safari only lets a page make sound after a touch: the audio is started on the first one.
 */

type AudioContextClass = typeof AudioContext;

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (context) return context;
  if (typeof window === "undefined") return null;
  const Context: AudioContextClass | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;
  if (!Context) return null;
  try {
    context = new Context();
  } catch {
    return null;
  }
  return context;
}

/** Starts the audio on the first touch, as Safari requires. Call once, in the browser. */
export function unlockAudioOnFirstTouch(): void {
  const unlock = () => {
    if (soundSetting.isOn()) void audio()?.resume();
    document.removeEventListener("pointerdown", unlock);
  };
  document.addEventListener("pointerdown", unlock);
}

/** Plays a sound, if sounds are on. Never fails: a phone without audio simply stays quiet. */
export function playSound(name: SoundName): void {
  if (!soundSetting.isOn()) return;
  const output = audio();
  if (!output) return;
  try {
    if (output.state === "suspended") void output.resume();
    const now = output.currentTime;
    for (const note of SOUNDS[name]) {
      const start = now + note.start;
      const end = start + note.duration;
      const oscillator = output.createOscillator();
      const gain = output.createGain();
      oscillator.type = note.wave;
      oscillator.frequency.setValueAtTime(note.frequency, start);
      if (note.glideTo) oscillator.frequency.exponentialRampToValueAtTime(note.glideTo, end);
      // A soft attack and fade, so no note clicks.
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(note.volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(output.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.05);
    }
  } catch {
    // Audio refused by the browser: stay quiet.
  }
}
