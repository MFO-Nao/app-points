import { CHEEK } from "../drawing";

type CheeksProps = { x: number; y: number; rx: number; opacity?: number };

/** Pink cheeks, a little fainter as the creature grows up. */
export default function Cheeks({ x, y, rx, opacity = 0.5 }: CheeksProps) {
  return (
    <g data-part="cheeks" fill={CHEEK} opacity={opacity}>
      <ellipse cx={-x} cy={y} rx={rx} ry={rx * 0.6} />
      <ellipse cx={x} cy={y} rx={rx} ry={rx * 0.6} />
    </g>
  );
}
