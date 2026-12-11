import { INK } from "../drawing";

type MuzzleProps = { cx?: number; y: number; width: number };

/** Small nose above a mouth curling up on both sides. */
export default function Muzzle({ cx = 0, y, width }: MuzzleProps) {
  const curl = y + width * 0.75;
  return (
    <g data-part="mouth" transform={`translate(${cx} 0)`}>
      <path
        d={`M-3.2,${y - 5} Q0,${y - 7} 3.2,${y - 5} Q1.5,${y - 1.5} 0,${y - 1.5} Q-1.5,${y - 1.5} -3.2,${y - 5}Z`}
        fill={INK}
      />
      <path
        d={`M${-width},${y} Q${-width / 2},${curl} 0,${y} Q${width / 2},${curl} ${width},${y}`}
        fill="none"
        stroke={INK}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}
