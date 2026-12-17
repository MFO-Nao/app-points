// App identity and interface colours (not game values: the per-child
// creature palettes belong in src/config/game.ts).
// Keep `background`, `foreground`, `danger`, `surface` and `night` in sync with src/app/globals.css,
// which cannot import TypeScript.

export const APP_NAME = "Éclo";
export const APP_DESCRIPTION = "Fais grandir ta créature grâce à tes bons comportements.";

export const theme = {
  background: "#fff8f0",
  foreground: "#3d3a4b",
  /** Error messages. */
  danger: "#993c1d",
  /** Cards and round buttons laid on the background. */
  surface: "#ffffff",
  /**
   * The creature's screen while it sleeps (US-41): a night blue, the text and the errors light on it
   * (contrast AA), and the cards a little lighter than the night.
   */
  night: {
    background: "#1e2340",
    foreground: "#eef0ff",
    danger: "#ffb4a0",
    surface: "#2c3360",
    /** The moon and the stars, on the night and on the « Dormir » button. */
    star: "#fac775",
  },
  icon: {
    egg: "#5dcaa5",
    eggSpot: "#0f6e56",
    eggShine: "#e1f5ee",
  },
} as const;
