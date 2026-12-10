import { ACCESSORIES, type AccessoryId, type StageId } from "@/config/game";
import { ACCESSORY_DRAWINGS } from "./accessoryDrawings";

/** Where an accessory sits on the creature, in the body's coordinates (feet at the origin). */
type Placement = { x: number; y: number; sx: number; rotate?: number };

type WornStage = Exclude<StageId, "egg">;

/**
 * Placement of each accessory at each stage after the egg. Each stage has its own body (see
 * src/components/creature/bodies), so each has its own placements: glasses on the eyes, hats
 * between the ears and in front of the mane, the scarf under the mouth. Part of the creature's
 * look, not a game value.
 */
const PLACEMENTS: Record<AccessoryId, Record<WornStage, Placement>> = {
  bow: {
    baby: { x: 42, y: -94, sx: 0.4, rotate: 20 },
    small: { x: 48, y: -84, sx: 0.38, rotate: 20 },
    big: { x: 54, y: -96, sx: 0.4, rotate: 20 },
    adult: { x: 44, y: -170, sx: 0.38, rotate: 20 },
  },
  glasses: {
    baby: { x: 0, y: -66, sx: 0.95 },
    small: { x: 0, y: -76, sx: 0.9 },
    big: { x: 0, y: -90, sx: 0.9 },
    adult: { x: 0, y: -153, sx: 0.95 },
  },
  beanie: {
    baby: { x: 0, y: -116, sx: 1.1 },
    small: { x: 0, y: -122, sx: 0.75 },
    big: { x: 0, y: -136, sx: 0.78 },
    adult: { x: 0, y: -194, sx: 0.72 },
  },
  // On the other side of the head from the bow, so both can be worn.
  flower: {
    baby: { x: -42, y: -94, sx: 0.4, rotate: -15 },
    small: { x: -48, y: -84, sx: 0.38, rotate: -15 },
    big: { x: -54, y: -96, sx: 0.4, rotate: -15 },
    adult: { x: -44, y: -170, sx: 0.38, rotate: -15 },
  },
  scarf: {
    baby: { x: 0, y: -14, sx: 1.05 },
    small: { x: 0, y: -22, sx: 1.1 },
    big: { x: 0, y: -32, sx: 1.2 },
    adult: { x: 0, y: -84, sx: 1.2 },
  },
  crown: {
    baby: { x: 0, y: -112, sx: 0.8 },
    small: { x: 0, y: -124, sx: 0.7 },
    big: { x: 0, y: -138, sx: 0.72 },
    adult: { x: 0, y: -198, sx: 0.7 },
  },
};

type CreatureAccessoriesProps = {
  accessories: readonly AccessoryId[];
  stage: WornStage;
};

/** The accessories a creature wears, each in its place for the stage, in the game's order. */
export default function CreatureAccessories({ accessories, stage }: CreatureAccessoriesProps) {
  return ACCESSORIES.filter((accessory) => accessories.includes(accessory.id)).map(({ id }) => {
    const { x, y, sx, rotate = 0 } = PLACEMENTS[id][stage];
    return (
      <g
        key={id}
        data-part="accessory"
        data-accessory={id}
        transform={`translate(${x} ${y}) rotate(${rotate}) scale(${sx})`}
      >
        {ACCESSORY_DRAWINGS[id]}
      </g>
    );
  });
}
