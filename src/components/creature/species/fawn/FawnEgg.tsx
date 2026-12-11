import { ellipsePath, round } from "../../drawing";
import EggCrack from "../../parts/EggCrack";
import Shine from "../../parts/Shine";
import SoftShape from "../../parts/SoftShape";
import type { EggProps } from "../types";

export const FAWN_SHELL =
  "M0,-114 C29,-114 53,-76 53,-46 C53,-16 32,0 0,0 C-32,0 -53,-16 -53,-46 C-53,-76 -29,-114 0,-114Z";

/** White spots of a fawn's coat: position and size. */
const SPOTS = [
  [2, -99, 4.5],
  [-13, -85, 5.5],
  [16, -82, 6],
  [-27, -66, 6.5],
  [3, -62, 7],
  [32, -58, 6],
  [-42, -42, 5.5],
  [-14, -44, 7],
  [18, -40, 7],
  [43, -36, 5.5],
]
  .map(([x, y, r]) => ellipsePath(x, y, r, round(r * 0.85)))
  .join(" ");

const SCALLOPS =
  "M-70,-20 Q-56,-32 -42,-20 Q-28,-32 -14,-20 Q0,-32 14,-20 Q28,-32 42,-20 Q56,-32 70,-20 V10 H-70Z";

const LEAF = "M0,0 C2,-12 12,-20 27,-19 C26,-6 15,3 0,0Z";
const LEAVES = [
  { mirror: -1, angle: 4 },
  { mirror: 1, angle: -14 },
] as const;

/** Plump egg with light spots, a scalloped base and two leaves sprouting on top. */
export default function FawnEgg({ palette, cracked = false }: EggProps) {
  return (
    <g data-part="egg">
      <g data-part="egg-sprout">
        <path d="M0,-110 L0,-119" stroke={palette.dark} strokeWidth="4" strokeLinecap="round" />
        {LEAVES.map(({ mirror, angle }) => (
          <SoftShape
            key={mirror}
            d={LEAF}
            fill={palette.body}
            palette={palette}
            shade={3}
            outlineWidth={2.2}
            transform={`translate(0 -118) scale(${mirror * 0.85} 0.85) rotate(${angle})`}
          />
        ))}
      </g>
      <SoftShape d={FAWN_SHELL} fill={palette.body} palette={palette} shade={8}>
        <path data-part="egg-dots" d={`${SCALLOPS} ${SPOTS}`} fill={palette.light} />
        <Shine cx={-29} cy={-76} rx={5.5} ry={13} rotate={26} />
      </SoftShape>
      {cracked && <EggCrack palette={palette} y={-86} halfWidth={30} />}
    </g>
  );
}
