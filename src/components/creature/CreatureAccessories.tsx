import { ACCESSORIES, type AccessoryId, type StageId } from "@/config/game";
import { ACCESSORY_DRAWINGS } from "./accessoryDrawings";

/** Where an accessory sits on the creature, in the body's coordinates (feet at the origin). */
type Placement = { x: number; y: number; sx: number; sy?: number; rotate?: number };

type WornStage = Exclude<StageId, "egg">;

/**
 * Placement of each accessory at each stage after the egg, and whether it is drawn behind the
 * body. The body keeps its proportions from stage to stage (the whole drawing is scaled), but ears
 * appear at the small stage: the beanie narrows so the ears still show.
 * Part of the creature's look, not a game value.
 */
const PLACEMENTS: Record<AccessoryId, { behind: boolean; at: Record<WornStage, Placement> }> = {
  bow: {
    behind: false,
    at: {
      baby: { x: 46, y: -90, sx: 0.4, rotate: 20 },
      small: { x: 46, y: -90, sx: 0.4, rotate: 20 },
      big: { x: 46, y: -90, sx: 0.4, rotate: 20 },
      adult: { x: 46, y: -90, sx: 0.4, rotate: 20 },
    },
  },
  beanie: {
    behind: false,
    at: {
      baby: { x: 0, y: -117, sx: 1.1 },
      small: { x: 0, y: -112, sx: 0.92 },
      big: { x: 0, y: -112, sx: 0.92 },
      adult: { x: 0, y: -112, sx: 0.92 },
    },
  },
  glasses: {
    behind: false,
    at: {
      baby: { x: 0, y: -74, sx: 0.95 },
      small: { x: 0, y: -74, sx: 0.95 },
      big: { x: 0, y: -74, sx: 0.95 },
      adult: { x: 0, y: -74, sx: 0.95 },
    },
  },
  scarf: {
    behind: false,
    at: {
      baby: { x: 0, y: -31, sx: 1.15 },
      small: { x: 0, y: -31, sx: 1.15 },
      big: { x: 0, y: -31, sx: 1.15 },
      adult: { x: 0, y: -31, sx: 1.15 },
    },
  },
  cape: {
    behind: true,
    at: {
      baby: { x: 0, y: -66, sx: 2, sy: 1.28 },
      small: { x: 0, y: -66, sx: 2, sy: 1.28 },
      big: { x: 0, y: -66, sx: 2, sy: 1.28 },
      adult: { x: 0, y: -66, sx: 2, sy: 1.28 },
    },
  },
  "flower-crown": {
    behind: false,
    at: {
      baby: { x: 0, y: -110, sx: 0.95 },
      small: { x: 0, y: -114, sx: 1 },
      big: { x: 0, y: -114, sx: 1 },
      adult: { x: 0, y: -114, sx: 1 },
    },
  },
};

type CreatureAccessoriesProps = {
  accessories: readonly AccessoryId[];
  stage: WornStage;
  /** The accessories drawn behind the body (the cape), or the ones drawn over it. */
  layer: "behind" | "front";
};

/** The accessories a creature wears, each in its place for the stage, in the game's order. */
export default function CreatureAccessories({
  accessories,
  stage,
  layer,
}: CreatureAccessoriesProps) {
  return ACCESSORIES.filter(
    (accessory) =>
      accessories.includes(accessory.id) &&
      PLACEMENTS[accessory.id].behind === (layer === "behind"),
  ).map(({ id }) => {
    const { x, y, sx, sy = sx, rotate = 0 } = PLACEMENTS[id].at[stage];
    return (
      <g
        key={id}
        data-part="accessory"
        data-accessory={id}
        transform={`translate(${x} ${y}) rotate(${rotate}) scale(${sx} ${sy})`}
      >
        {ACCESSORY_DRAWINGS[id]}
      </g>
    );
  });
}
