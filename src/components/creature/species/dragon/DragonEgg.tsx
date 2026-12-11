import EggCrack from "../../parts/EggCrack";
import Shine from "../../parts/Shine";
import SoftShape from "../../parts/SoftShape";
import type { EggProps } from "../types";

export const DRAGON_SHELL =
  "M0,-128 C26,-128 47,-80 47,-48 C47,-17 28,0 0,0 C-28,0 -47,-17 -47,-48 C-47,-80 -26,-128 0,-128Z";

const ROWS = 8;
const COLUMNS = [-3, -2, -1, 0, 1, 2, 3];

/** Rows of scales from the top, every other row shifted by half a scale; a few are light. */
const SCALES = Array.from({ length: ROWS }, (_, row) =>
  COLUMNS.map((column) => ({
    x: column * 22 + (row % 2 === 0 ? 0 : 11),
    y: -130 + row * 17,
    light: (row * 2 + column * 3 + 14) % 7 === 0,
  })),
).flat();

const edge = (x: number, y: number) =>
  `M${x - 11},${y} Q${x - 11},${y + 13} ${x},${y + 17} Q${x + 11},${y + 13} ${x + 11},${y}`;

const EDGES = SCALES.map(({ x, y }) => edge(x, y)).join(" ");
const LIGHT_SCALES = SCALES.filter(({ light }) => light)
  .map(({ x, y }) => `${edge(x, y)} Q${x},${y - 8} ${x - 11},${y}Z`)
  .join(" ");

/** Tall, pointed egg covered in scales. */
export default function DragonEgg({ palette, cracked = false }: EggProps) {
  return (
    <g data-part="egg">
      <SoftShape d={DRAGON_SHELL} fill={palette.body} palette={palette} shade={8}>
        <g data-part="egg-scales">
          <path d={LIGHT_SCALES} fill={palette.light} opacity="0.75" />
          <path
            d={EDGES}
            fill="none"
            stroke={palette.dark}
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.45"
          />
        </g>
        <Shine cx={-19} cy={-94} rx={5} ry={13} rotate={22} />
      </SoftShape>
      {cracked && <EggCrack palette={palette} y={-95} halfWidth={25} />}
    </g>
  );
}
