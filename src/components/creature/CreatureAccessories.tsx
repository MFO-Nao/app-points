import { ACCESSORIES, type AccessoryId, type StageId } from "@/config/game";
import { ACCESSORY_DRAWINGS } from "./accessoryDrawings";

/** Where an accessory sits on the creature, in the body's coordinates (feet at the origin). */
type Placement = { x: number; y: number; sx: number; sy?: number; rotate?: number };

type WornStage = Exclude<StageId, "egg">;

/**
 * Placement of each accessory at each stage after the egg. The body keeps its proportions from
 * stage to stage (the whole drawing is scaled), but ears appear at the small stage: the hats narrow
 * so the ears still show. Part of the creature's look, not a game value.
 */
const PLACEMENTS: Record<AccessoryId, Record<WornStage, Placement>> = {
  bow: {
    baby: { x: 46, y: -90, sx: 0.4, rotate: 20 },
    small: { x: 46, y: -90, sx: 0.4, rotate: 20 },
    big: { x: 46, y: -90, sx: 0.4, rotate: 20 },
    adult: { x: 46, y: -90, sx: 0.4, rotate: 20 },
  },
  glasses: {
    baby: { x: 0, y: -74, sx: 0.95 },
    small: { x: 0, y: -74, sx: 0.95 },
    big: { x: 0, y: -74, sx: 0.95 },
    adult: { x: 0, y: -74, sx: 0.95 },
  },
  beanie: {
    baby: { x: 0, y: -117, sx: 1.1 },
    small: { x: 0, y: -112, sx: 0.92 },
    big: { x: 0, y: -112, sx: 0.92 },
    adult: { x: 0, y: -112, sx: 0.92 },
  },
  // On the other side of the head from the bow, so both can be worn.
  flower: {
    baby: { x: -44, y: -92, sx: 0.4, rotate: -15 },
    small: { x: -44, y: -92, sx: 0.4, rotate: -15 },
    big: { x: -44, y: -92, sx: 0.4, rotate: -15 },
    adult: { x: -44, y: -92, sx: 0.4, rotate: -15 },
  },
  scarf: {
    baby: { x: 0, y: -31, sx: 1.15 },
    small: { x: 0, y: -31, sx: 1.15 },
    big: { x: 0, y: -31, sx: 1.15 },
    adult: { x: 0, y: -31, sx: 1.15 },
  },
  crown: {
    baby: { x: 0, y: -114, sx: 0.8 },
    small: { x: 0, y: -116, sx: 0.8 },
    big: { x: 0, y: -116, sx: 0.8 },
    adult: { x: 0, y: -116, sx: 0.8 },
  },
};

type CreatureAccessoriesProps = {
  accessories: readonly AccessoryId[];
  stage: WornStage;
};

/** The accessories a creature wears, each in its place for the stage, in the game's order. */
export default function CreatureAccessories({ accessories, stage }: CreatureAccessoriesProps) {
  return ACCESSORIES.filter((accessory) => accessories.includes(accessory.id)).map(({ id }) => {
    const { x, y, sx, sy = sx, rotate = 0 } = PLACEMENTS[id][stage];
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
