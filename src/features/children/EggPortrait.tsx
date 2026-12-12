import Creature from "@/components/creature/Creature";
import type { PaletteId, SpeciesId } from "@/config/game";

/** Part of the creature's drawing (280 wide) where the egg stands: a square around it. */
const DRAWING_WIDTH = 280;
const CROP = { left: 65, top: 92, size: 150 };
const percent = (units: number) => `${(units / CROP.size) * 100}%`;

/** An egg seen up close: in the creature's drawing, it leaves room for the adult it will become. */
export default function EggPortrait({ species, color }: { species: SpeciesId; color: PaletteId }) {
  return (
    <span className="relative block aspect-square w-full overflow-hidden">
      <span
        className="absolute"
        style={{
          width: percent(DRAWING_WIDTH),
          left: percent(-CROP.left),
          top: percent(-CROP.top),
        }}
      >
        <Creature stage="egg" species={species} color={color} className="w-full" />
      </span>
    </span>
  );
}
