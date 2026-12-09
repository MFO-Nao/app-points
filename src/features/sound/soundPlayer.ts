import { soundSetting } from "@/data/soundSetting";
import { SOUNDS, type SoundName } from "./sounds";

/**
 * Plays the app's sounds with the Web Audio API, unless they are turned off in the settings.
 * Safari only lets a page make sound after a touch (a `touchend` or a `click`, not a
 * `pointerdown`): the audio is started on the first one, whether sounds are on or not, so that
 * sounds played later, out of a touch (a celebration), are heard.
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

const UNLOCKING_EVENTS = ["touchend", "click"] as const;

/**
 * Starts the audio on the first touch that Safari accepts, and keeps trying on the next touches
 * until it runs. Returns a function that stops listening.
 */
export function unlockAudioOnFirstTouch(): () => void {
  const stop = () =>
    UNLOCKING_EVENTS.forEach((type) => document.removeEventListener(type, unlock, true));
  function unlock() {
    const output = audio();
    if (!output) return stop();
    try {
      // A silent note played during the touch is what lets Safari make sound afterwards.
      const silence = output.createGain();
      silence.gain.value = 0;
      const oscillator = output.createOscillator();
      oscillator.connect(silence).connect(output.destination);
      oscillator.start();
      oscillator.stop(output.currentTime + 0.01);
      void output
        .resume()
        .then(() => {
          if (output.state === "running") stop();
        })
        // Refused: try again on the next touch.
        .catch(() => {});
    } catch {
      // Audio refused: try again on the next touch.
    }
  }
  UNLOCKING_EVENTS.forEach((type) => document.addEventListener(type, unlock, true));
  return stop;
}

/** Plays a sound, if sounds are on. Never fails: a phone without audio simply stays quiet. */
export function playSound(name: SoundName): void {
  if (!soundSetting.isOn()) return;
  const output = audio();
  if (!output) return;
  try {
    // Suspended, or interrupted by a call or the background on iPhone.
    if (output.state !== "running") void output.resume().catch(() => {});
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
