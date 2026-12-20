// All game values live here: stages, accessories, thresholds, palettes and the most points in a gift.
// Changing a value here must not require any other code change.
//
// To change the rhythm of the game, edit the thresholds and points below, then run
// `npm test` and `npm run check:config`. The config test (game.test.ts) checks the rules:
// - stage thresholds start at 0 and go up;
// - accessory thresholds go up, after hatching, never on a stage threshold;
// - MAX_POINTS_PER_GIFT is a whole number above 0, DEFAULT_POINTS_PER_GIFT one it allows;
// - the egg cracks part of the way to hatching (EGG_CRACK_RATIO between 0 and 1).
// Stages and unlocked accessories are derived from the total: nothing stored needs updating.
// Only UNDO_WINDOW_MINUTES is also written in the database (see its comment).
// The Flutter app mirrors every value in mobile/lib/config/game.dart (ADR 0034): change it the same
// way, then run `node scripts/game-json.mjs`; the CI fails while the two differ.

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
 * Share of the way from the egg to hatching after which the egg shows a crack, from 0 to 1.
 * With 2 / 3, hatching at 30 points and points given 10 by 10, the crack shows from 20 points.
 */
export const EGG_CRACK_RATIO = 2 / 3;

/** Where accessories go on a creature, in the order of the wardrobe. One accessory each. */
export const SLOTS = [
  { id: "head", label: "Tête" },
  { id: "eyes", label: "Yeux" },
  { id: "neck", label: "Cou" },
  { id: "forehead", label: "Front" },
] as const;

export type SlotId = (typeof SLOTS)[number]["id"];

/**
 * Accessories a creature earns along the way, between two stages. `threshold` is the total of
 * points that unlocks the accessory: unlocks are derived from the total, never stored. A creature
 * wears one accessory per `slot`: wearing one takes the others off.
 */
export const ACCESSORIES = [
  { id: "bow", label: "Nœud", threshold: 60, slot: "forehead" },
  { id: "bowtie", label: "Nœud papillon", threshold: 80, slot: "neck" },
  { id: "glasses", label: "Lunettes rondes", threshold: 100, slot: "eyes" },
  { id: "cap", label: "Casquette", threshold: 125, slot: "head" },
  { id: "beanie", label: "Bonnet", threshold: 200, slot: "head" },
  { id: "sunglasses", label: "Lunettes de soleil", threshold: 240, slot: "eyes" },
  { id: "flower", label: "Fleur", threshold: 280, slot: "forehead" },
  { id: "bandana", label: "Foulard", threshold: 340, slot: "neck" },
  { id: "ladybug", label: "Coccinelle", threshold: 450, slot: "forehead" },
  { id: "scarf", label: "Écharpe", threshold: 500, slot: "neck" },
  { id: "heart-glasses", label: "Lunettes cœur", threshold: 570, slot: "eyes" },
  { id: "crown", label: "Couronne", threshold: 650, slot: "head" },
  { id: "hero-mask", label: "Masque de héros", threshold: 725, slot: "eyes" },
  { id: "star", label: "Étoile", threshold: 900, slot: "forehead" },
  { id: "medal", label: "Médaille", threshold: 1050, slot: "neck" },
  { id: "wizard-hat", label: "Chapeau magique", threshold: 1200, slot: "head" },
] as const;

export type AccessoryId = (typeof ACCESSORIES)[number]["id"];
export type Accessory = (typeof ACCESSORIES)[number];

/** What the creatures eat (US-39): each species has its own food, drawn in its colors. */
export const FOODS = [
  { id: "fish", label: "Poisson" },
  { id: "berry", label: "Baie" },
  { id: "pepper", label: "Piment doux" },
] as const;

export type FoodId = (typeof FOODS)[number]["id"];

/**
 * Species a creature can be. Each one hides in its own kind of egg: before hatching, only `eggLabel`
 * may be shown or read aloud, so that the species stays a surprise. `reveal` announces it when the
 * egg hatches. `food` is what it eats once hatched. Every species follows the same
 * rules: same points, same thresholds, same accessories.
 */
export const SPECIES = [
  {
    id: "feline",
    label: "Félin",
    eggLabel: "Œuf tigré",
    reveal: "C'est un félin !",
    food: "fish",
  },
  {
    id: "dragon",
    label: "Dragon",
    eggLabel: "Œuf à écailles",
    reveal: "C'est un dragon !",
    food: "pepper",
  },
  { id: "fawn", label: "Faon", eggLabel: "Œuf tacheté", reveal: "C'est un faon !", food: "berry" },
] as const satisfies readonly (Record<string, string> & { food: FoodId })[];

export type SpeciesId = (typeof SPECIES)[number]["id"];
export type Species = (typeof SPECIES)[number];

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

/**
 * The most points a parent can give at once. It keeps the pace of the game, and the slider
 * precise enough: the more values, the narrower each one under the finger.
 */
export const MAX_POINTS_PER_GIFT = 50;

/** Where the slider starts each time a parent gives points. */
export const DEFAULT_POINTS_PER_GIFT = 10;

/**
 * What points were given for before parents wrote the reason themselves. No longer offered: they
 * only name those points in the history.
 */
export const PAST_CATEGORIES = [
  { id: "tidy-room", label: "Ranger sa chambre" },
  { id: "first-time-listening", label: "Écouter du premier coup" },
  { id: "heart", label: "Coup de cœur" },
] as const;

/**
 * A point given by mistake can be undone for this long after it was given (the only way points
 * ever go down). The database applies the same limit: see the point_events undo migration.
 */
export const UNDO_WINDOW_MINUTES = 5;

/**
 * How long a parent can give a child to finish a mission, in minutes, shortest first. The database
 * accepts up to 31 days (see the missions migration; a test checks these stay below).
 */
export const MISSION_DURATIONS_MINUTES = [30, 60, 1440, 4320, 10080] as const;

/** The most missions a child has running at once: enough for two or three, never a long list. */
export const MAX_RUNNING_MISSIONS = 3;

/**
 * How long a creature stays full after a meal, in minutes (US-39): « Nourrir » waits until then.
 * The database refuses a second meal meanwhile, with the value the app sends, kept between a
 * minute and a day (see the meals migration).
 */
export const MEAL_FULL_MINUTES = 120;

/**
 * How long after each meal a little poop appears by the creature, in minutes (US-40). It is read
 * from the meal's time, so it appears even when no phone is open.
 */
export const POOP_DELAY_MINUTES = 180;

/**
 * Points a child gets for a care (US-43): feeding the creature, or cleaning one of its poops. The
 * database writes them with the care, and keeps them between 0 and 10 (see the care points
 * migration). Going to bed gives none.
 */
export const CARE_POINTS = 1;

/** The most poops shown at once by a creature: they stand on either side of it, never over it. */
export const MAX_VISIBLE_POOPS = 3;

/**
 * The pictures a routine can have (US-44), drawn in src/components/routine/RoutineIcon.tsx, the
 * first one chosen by default. The database refuses any other (see the routines migration; a test
 * checks they match).
 */
export const ROUTINE_ICONS = [
  { id: "moon", label: "Lune" },
  { id: "sun", label: "Soleil" },
  { id: "toothbrush", label: "Brosse à dents" },
  { id: "bath", label: "Bain" },
  { id: "pajamas", label: "Pyjama" },
  { id: "book", label: "Livre" },
  { id: "bag", label: "Cartable" },
  { id: "plate", label: "Repas" },
  { id: "toys", label: "Ranger" },
  { id: "heart", label: "Câlin" },
  { id: "star", label: "Étoile" },
  { id: "sport", label: "Sport" },
] as const;

export type RoutineIconId = (typeof ROUTINE_ICONS)[number]["id"];

/** The most routines a child has: a few good habits, never a long list. */
export const MAX_ROUTINES = 3;

/** The most things to do in a routine: short enough for a child to remember. */
export const MAX_ROUTINE_TASKS = 8;

/**
 * When a new routine appears and goes, in minutes from midnight, before the parent changes them:
 * an evening routine, from 19:00 to 21:00.
 */
export const DEFAULT_ROUTINE_START_MINUTES = 1140;
export const DEFAULT_ROUTINE_END_MINUTES = 1260;
