import type { Palette } from "@/config/game";
import { ellipsePath, INK } from "./drawing";
import ShadedShape from "./parts/ShadedShape";
import Shine from "./parts/Shine";

/** Egg outline, pointier at the top, with its base at the origin. */
export const EGG_PATH =
  "M0,-120 C30,-120 50,-74 50,-46 C50,-16 30,0 0,0 C-30,0 -50,-16 -50,-46 C-50,-74 -30,-120 0,-120Z";

/** Top edge of the zigzag band: where the shell splits when the egg hatches. */
export const BAND_TOP =
  "M-60,-58 L-44,-70 L-30,-58 L-15,-70 L0,-58 L15,-70 L30,-58 L44,-70 L60,-58";
const BAND = `${BAND_TOP} L60,-46 L44,-58 L30,-46 L15,-58 L0,-46 L-15,-58 L-30,-46 L-44,-58 L-60,-46Z`;

/** Shadow on the bottom right, over the band and the spots: all the egg outside a lit ellipse. */
const SHADOW = `M60,-130 L60,10 L-60,10 L-60,-130Z ${ellipsePath(-9, -66, 50, 62)}`;

/** Crack across the top of the shell, once hatching is near. */
const CRACK = "M-30,-98 L-20,-90 L-12,-100 L-2,-88 L8,-98 L16,-90 L26,-100";

type EggProps = {
  palette: Palette;
  /** Shows a crack at the top: hatching is near. */
  cracked?: boolean;
};

/** Egg with a zigzag band and spots in the body color, drawn with its base at the origin. */
export default function Egg({ palette, cracked = false }: EggProps) {
  return (
    <g data-part="egg">
      <ShadedShape d={EGG_PATH} fill={palette.light} palette={palette} shade={false}>
        <path d={BAND} fill={palette.body} />
        <g data-part="egg-spots" fill={palette.body}>
          <ellipse cx="-14" cy="-94" rx="7" ry="5.5" />
          <ellipse cx="14" cy="-100" rx="4" ry="3.2" />
          <ellipse cx="-20" cy="-24" rx="5" ry="4" />
          <ellipse cx="16" cy="-20" rx="8" ry="6" />
        </g>
        <path d={SHADOW} fill={palette.dark} opacity="0.14" fillRule="evenodd" />
        <Shine cx={-24} cy={-88} rx={6} ry={15} rotate={20} />
      </ShadedShape>
      {cracked && (
        <path
          data-part="egg-crack"
          d={CRACK}
          fill="none"
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}
