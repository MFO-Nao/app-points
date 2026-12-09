// All game values live here: stages, thresholds and palettes.
// Changing a value here must not require any other code change.

/** Creature stages, in growth order. `threshold` is the total of points needed to reach the stage. */
export const STAGES = [
  { id: "egg", label: "Œuf", threshold: 0 },
  { id: "baby", label: "Bébé", threshold: 30 },
  { id: "small", label: "Petit", threshold: 150 },
  { id: "big", label: "Grand", threshold: 400 },
  { id: "adult", label: "Adulte", threshold: 800 },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

/**
 * Colors a child can pick for their creature.
 * Each palette has three tones: body, dark details and light belly.
 */
export const PALETTES = [
  { id: "mint", label: "Menthe", body: "#5dcaa5", dark: "#0f6e56", light: "#e1f5ee" },
  { id: "lavender", label: "Lavande", body: "#afa9ec", dark: "#534ab7", light: "#eeedfe" },
  { id: "coral", label: "Corail", body: "#f0997b", dark: "#993c1d", light: "#faece7" },
  { id: "sky", label: "Ciel", body: "#85b7eb", dark: "#185fa5", light: "#e6f1fb" },
  { id: "sun", label: "Soleil", body: "#fac775", dark: "#854f0b", light: "#faeeda" },
  { id: "pink", label: "Rose", body: "#ed93b1", dark: "#993556", light: "#fbeaf0" },
] as const;

export type PaletteId = (typeof PALETTES)[number]["id"];
export type Palette = (typeof PALETTES)[number];

/** Behaviors a parent can reward. Each one is worth a fixed number of points. */
export const CATEGORIES = [
  { id: "tidy-room", label: "Ranger sa chambre", points: 10 },
  { id: "first-time-listening", label: "Écouter du premier coup", points: 10 },
  { id: "heart", label: "Coup de cœur", points: 10 },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export type Category = (typeof CATEGORIES)[number];

/**
 * A point given by mistake can be undone for this long after it was given (the only way points
 * ever go down). The database applies the same limit: see the point_events undo migration.
 */
export const UNDO_WINDOW_MINUTES = 5;
