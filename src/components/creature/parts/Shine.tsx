import { WHITE } from "../drawing";

type ShineProps = { cx: number; cy: number; rx: number; ry: number; rotate?: number };

/** Light spot on the top left of a shape, where the light hits. */
export default function Shine({ cx, cy, rx, ry, rotate = -35 }: ShineProps) {
  return (
    <ellipse
      cx={cx}
      cy={cy}
      rx={rx}
      ry={ry}
      fill={WHITE}
      opacity="0.4"
      transform={`rotate(${rotate} ${cx} ${cy})`}
    />
  );
}
