import { CHEEK } from "../drawing";

type CheeksProps = { cx?: number; x: number; y: number; rx: number; opacity?: number };

/** Pink cheeks, a little fainter as the creature grows up. */
export default function Cheeks({ cx = 0, x, y, rx, opacity = 0.5 }: CheeksProps) {
  return (
    <g data-part="cheeks" fill={CHEEK} opacity={opacity}>
      <ellipse cx={cx - x} cy={y} rx={rx} ry={rx * 0.6} />
      <ellipse cx={cx + x} cy={y} rx={rx} ry={rx * 0.6} />
    </g>
  );
}
