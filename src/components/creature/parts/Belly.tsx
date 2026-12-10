import type { Palette } from "@/config/game";
import { ellipsePath } from "../drawing";

type BellyProps = {
  palette: Palette;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Scale lines across the belly of the older stages. */
  plates?: number;
};

/** Light belly, with scale lines once the creature is older. */
export default function Belly({ palette, cx, cy, rx, ry, plates = 0 }: BellyProps) {
  const lines = Array.from({ length: plates }, (_, index) => {
    const y = cy - ry + (2 * ry * (index + 1)) / (plates + 1);
    const half = rx * Math.sqrt(1 - ((y - cy) / ry) ** 2) * 0.8;
    return `M${-half + cx},${y} Q${cx},${y + 5} ${half + cx},${y}`;
  });
  return (
    <g data-part="belly">
      <path d={ellipsePath(cx, cy, rx, ry)} fill={palette.light} />
      {lines.map((d) => (
        <path
          key={d}
          d={d}
          stroke={palette.dark}
          strokeWidth="2"
          opacity="0.3"
          fill="none"
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}
