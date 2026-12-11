import { round, SIDES } from "../../drawing";
import EggCrack from "../../parts/EggCrack";
import Shine from "../../parts/Shine";
import SoftShape from "../../parts/SoftShape";
import type { EggProps } from "../types";

export const FELINE_SHELL =
  "M0,-112 C30,-112 51,-76 51,-47 C51,-17 30,0 0,0 C-30,0 -51,-17 -51,-47 C-51,-76 -30,-112 0,-112Z";

const TUFT =
  "M-9,5 C-12,-8 -2,-20 12,-18 C7,-14 7,-11 9,-8 C14,-10 19,-8 21,-4 C14,-3 12,4 7,10 L-6,9Z";
const TOP_STRIPES =
  "M-6,-120 L6,-120 Q6,-96 0,-86 Q-6,-96 -6,-120Z " +
  "M-22,-116 L-12,-116 Q-11,-100 -15,-92 Q-21,-100 -22,-116Z " +
  "M22,-116 L12,-116 Q11,-100 15,-92 Q21,-100 22,-116Z";

/** Stripes curling in from both sides: height, length, half thickness. */
const SIDE_STRIPES = [
  [-66, 27, 7],
  [-42, 36, 8],
  [-18, 27, 7],
] as const;

function sideStripe(side: 1 | -1, y: number, length: number, half: number) {
  return (
    `M${60 * side},${y - half} Q${round((60 - length * 0.6) * side)},${round(y - half * 0.8)} ${(56 - length) * side},${y + 4}` +
    ` Q${round((60 - length * 0.5) * side)},${round(y + half * 0.9)} ${60 * side},${y + half}Z`
  );
}

/** Round, light egg with tabby stripes and a tuft of fur on top. */
export default function FelineEgg({ palette, cracked = false }: EggProps) {
  return (
    <g data-part="egg">
      <SoftShape
        part="egg-tuft"
        d={TUFT}
        fill={palette.dark}
        palette={palette}
        shade={0}
        outlineWidth={1.5}
        transform="translate(0 -107) scale(0.95)"
      />
      <SoftShape d={FELINE_SHELL} fill={palette.light} palette={palette} shade={8}>
        <g data-part="egg-stripes" fill={palette.body}>
          <path d={TOP_STRIPES} />
          {SIDE_STRIPES.flatMap(([y, length, half]) =>
            SIDES.map((side) => (
              <path key={`${y} ${side}`} d={sideStripe(side, y, length, half)} />
            )),
          )}
        </g>
        <Shine cx={-25} cy={-80} rx={6} ry={13} rotate={24} />
      </SoftShape>
      {cracked && <EggCrack palette={palette} y={-84} halfWidth={30} />}
    </g>
  );
}
