// App identity and interface colours (not game values: the per-child
// creature palettes belong in src/config/game.ts).
// Keep `background`, `foreground`, `danger`, `surface` and `night` in sync with src/app/globals.css,
// which cannot import TypeScript, and with mobile/lib/config/theme.dart, for the Flutter app.

export const APP_NAME = "Éclo";
export const APP_DESCRIPTION = "Fais grandir ta créature grâce à tes bons comportements.";

/** The moon and the stars of the night, and the star out of an opened gift. */
const STAR = "#fac775";

export const theme = {
  background: "#fff8f0",
  foreground: "#3d3a4b",
  /** Error messages. */
  danger: "#993c1d",
  /** Cards and round buttons laid on the background. */
  surface: "#ffffff",
  /** The star out of an opened gift, on the gauge (US-42). */
  star: STAR,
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
    star: STAR,
  },
  icon: {
    egg: "#5dcaa5",
    eggSpot: "#0f6e56",
    eggShine: "#e1f5ee",
  },
} as const;
