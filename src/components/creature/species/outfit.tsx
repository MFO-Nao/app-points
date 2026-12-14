import { ACCESSORIES, type AccessoryId, type SlotId } from "@/config/game";
import { ACCESSORY_DRAWINGS } from "../accessoryDrawings";
import { round } from "../drawing";
import type { Head, Outfit } from "./types";

/** Where an accessory sits, in the body's coordinates (feet at the origin). */
type Placement = { x: number; y: number; scale: number; rotate?: number };

/**
 * Placement of each accessory from the head of the creature, so that it fits every species at every
 * stage. What goes on the forehead sits on its side, to show under a hat and leave the tuft alone.
 * Part of the creature's look, not a game value.
 */
const PLACEMENTS: Record<AccessoryId, (head: Head) => Placement> = {
  bow: ({ cx, cy, rx, ry }) => ({
    x: cx + rx * 0.9,
    y: cy - ry * 0.62,
    scale: rx / 82,
    rotate: 24,
  }),
  glasses: ({ cx, eyes }) => ({ x: cx, y: eyes.y, scale: eyes.gap / 22 }),
  beanie: ({ cx, cy, rx, ry }) => ({ x: cx, y: cy - ry * 1.2, scale: rx / 58 }),
  flower: ({ cx, cy, rx, ry }) => ({
    x: cx + rx * 0.9,
    y: cy - ry * 0.62,
    scale: rx / 88,
    rotate: 15,
  }),
  scarf: ({ cx, cy, rx, ry }) => ({ x: cx, y: cy + ry * 1.3, scale: rx / 50 }),
  crown: ({ cx, cy, rx, ry }) => ({ x: cx, y: cy - ry * 1.22, scale: rx / 66 }),
};

/** Layer of the body each slot belongs to: what hides its accessory, and what it hides. */
const LAYERS: Record<SlotId, keyof Outfit> = {
  head: "hat",
  eyes: "face",
  neck: "neck",
  forehead: "face",
};

/** The accessories a creature wears, ready to be drawn by its body at the right depth. */
export function outfitOf(accessories: readonly AccessoryId[], head: Head): Outfit {
  const layer = (name: keyof Outfit) => {
    const worn = ACCESSORIES.filter(
      ({ id, slot }) => accessories.includes(id) && LAYERS[slot] === name,
    );
    if (worn.length === 0) return null;
    return worn.map(({ id }) => {
      const { x, y, scale, rotate = 0 } = PLACEMENTS[id](head);
      return (
        <g
          key={id}
          data-part="accessory"
          data-accessory={id}
          transform={`translate(${round(x)} ${round(y)}) rotate(${rotate}) scale(${Math.round(scale * 100) / 100})`}
        >
          {ACCESSORY_DRAWINGS[id]}
        </g>
      );
    });
  };
  return { neck: layer("neck"), hat: layer("hat"), face: layer("face") };
}
