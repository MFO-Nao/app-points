// App identity and interface colours (not game values: the per-child
// creature palettes belong in src/config/game.ts).
// Keep `background`, `foreground` and `danger` in sync with src/app/globals.css,
// which cannot import TypeScript.

export const APP_NAME = "Éclo";
export const APP_DESCRIPTION = "Fais grandir ta créature grâce à tes bons comportements.";

export const theme = {
  background: "#fff8f0",
  foreground: "#3d3a4b",
  /** Error messages. */
  danger: "#993c1d",
  icon: {
    egg: "#5dcaa5",
    eggSpot: "#0f6e56",
    eggShine: "#e1f5ee",
  },
} as const;
