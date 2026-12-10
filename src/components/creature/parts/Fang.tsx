import { INK, WHITE } from "../drawing";

/** A small fang hanging from the top of the mouth, at (x, y). */
export default function Fang({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x - 2.5},${y} L${x},${y + 5} L${x + 2.5},${y}Z`}
      fill={WHITE}
      stroke={INK}
      strokeWidth="1"
      strokeLinejoin="round"
    />
  );
}
