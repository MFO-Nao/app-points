/**
 * The app's sounds, made by the phone from a few notes: no audio file, so nothing to license.
 * Short and soft, in the creature's round style.
 */

/** One note: a frequency (Hz), possibly gliding to another, from `start` for `duration` (s). */
export type Note = {
  frequency: number;
  glideTo?: number;
  start: number;
  duration: number;
  wave: OscillatorType;
  /** Loudness, from 0 to 1. */
  volume: number;
};

export type SoundName =
  "tap" | "evolution" | "accessory" | "success" | "crunch" | "bubbles" | "night" | "morning";

export const SOUNDS: Record<SoundName, readonly Note[]> = {
  // The creature is touched: a little rising « pop ».
  tap: [{ frequency: 520, glideTo: 880, start: 0, duration: 0.14, wave: "sine", volume: 0.25 }],
  // A new stage (or hatching): a short rising fanfare, C E G C.
  evolution: [
    { frequency: 523, start: 0, duration: 0.2, wave: "triangle", volume: 0.25 },
    { frequency: 659, start: 0.12, duration: 0.2, wave: "triangle", volume: 0.25 },
    { frequency: 784, start: 0.24, duration: 0.2, wave: "triangle", volume: 0.25 },
    { frequency: 1047, start: 0.36, duration: 0.5, wave: "triangle", volume: 0.3 },
  ],
  // A mission done: two quick bouncy notes, then a bright one held (G A, then D).
  success: [
    { frequency: 784, start: 0, duration: 0.12, wave: "square", volume: 0.08 },
    { frequency: 880, start: 0.1, duration: 0.12, wave: "square", volume: 0.08 },
    { frequency: 1175, start: 0.2, duration: 0.45, wave: "triangle", volume: 0.25 },
  ],
  // A new accessory: a bright chime.
  accessory: [
    { frequency: 1319, start: 0, duration: 0.3, wave: "sine", volume: 0.2 },
    { frequency: 1568, start: 0.1, duration: 0.35, wave: "sine", volume: 0.2 },
    { frequency: 2093, start: 0.2, duration: 0.5, wave: "sine", volume: 0.15 },
  ],
  // The creature eats (US-39): three soft crunches, one with each bite, then a happy little note.
  crunch: [
    { frequency: 220, glideTo: 140, start: 0.54, duration: 0.08, wave: "square", volume: 0.06 },
    { frequency: 230, glideTo: 150, start: 0.99, duration: 0.08, wave: "square", volume: 0.06 },
    { frequency: 240, glideTo: 160, start: 1.44, duration: 0.08, wave: "square", volume: 0.06 },
    { frequency: 880, glideTo: 1175, start: 1.7, duration: 0.25, wave: "sine", volume: 0.2 },
  ],
  // A poop cleaned (US-40): little bubbles popping, higher and higher.
  bubbles: [
    { frequency: 660, glideTo: 990, start: 0, duration: 0.09, wave: "sine", volume: 0.18 },
    { frequency: 780, glideTo: 1170, start: 0.1, duration: 0.09, wave: "sine", volume: 0.18 },
    { frequency: 920, glideTo: 1380, start: 0.2, duration: 0.09, wave: "sine", volume: 0.18 },
    { frequency: 1100, glideTo: 1650, start: 0.3, duration: 0.12, wave: "sine", volume: 0.15 },
  ],
  // Going to bed (US-41): a soft lullaby going down.
  night: [
    { frequency: 784, start: 0, duration: 0.35, wave: "sine", volume: 0.14 },
    { frequency: 659, start: 0.35, duration: 0.35, wave: "sine", volume: 0.13 },
    { frequency: 523, start: 0.7, duration: 0.6, wave: "sine", volume: 0.12 },
  ],
  // Waking up (US-41): a bright little call going up.
  morning: [
    { frequency: 523, start: 0, duration: 0.14, wave: "triangle", volume: 0.16 },
    { frequency: 659, start: 0.14, duration: 0.14, wave: "triangle", volume: 0.16 },
    { frequency: 784, start: 0.28, duration: 0.14, wave: "triangle", volume: 0.16 },
    { frequency: 1047, start: 0.42, duration: 0.3, wave: "triangle", volume: 0.14 },
  ],
};
