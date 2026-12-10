import type { Palette } from "@/config/game";

/** Three marks on the forehead, with their top at `y`. */
export default function Stripes({
  palette,
  y,
  width,
}: {
  palette: Palette;
  y: number;
  width: number;
}) {
  return (
    <g
      data-part="stripes"
      stroke={palette.dark}
      strokeWidth={width}
      strokeLinecap="round"
      fill="none"
    >
      <path d={`M-14,${y + 3} Q-12,${y + 11} -8,${y + 15}`} />
      <path d={`M0,${y} L0,${y + 11}`} />
      <path d={`M14,${y + 3} Q12,${y + 11} 8,${y + 15}`} />
    </g>
  );
}
