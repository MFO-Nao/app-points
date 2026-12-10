import type { Palette } from "@/config/game";
import { ellipsePath } from "../drawing";
import ShadedShape from "./ShadedShape";

type FeetProps = {
  palette: Palette;
  /** Distance of each foot from the middle, and its radii. */
  x: number;
  rx: number;
  ry: number;
  toes: number;
  toeGap: number;
};

/** Two feet resting on the ground (y = 0), with toe lines from the small stage on. */
export default function Feet({ palette, x, rx, ry, toes, toeGap }: FeetProps) {
  return (
    <g data-part="feet">
      {[-x, x].map((cx) => (
        <g key={cx}>
          <ShadedShape d={ellipsePath(cx, -ry + 2, rx, ry)} fill={palette.body} palette={palette} />
          {Array.from({ length: toes }, (_, index) => {
            const toeX = cx + (index - (toes - 1) / 2) * toeGap;
            return (
              <path
                key={toeX}
                d={`M${toeX},-6 L${toeX},-1`}
                stroke={palette.dark}
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.6"
              />
            );
          })}
        </g>
      ))}
    </g>
  );
}
