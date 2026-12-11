import { useId, type ReactNode } from "react";
import type { Palette } from "@/config/game";

type SoftShapeProps = {
  /** Closed SVG path of the shape. */
  d: string;
  fill: string;
  palette: Palette;
  /** Width of the shadow on the bottom right, as if lit from the top left. 0 for no shadow. */
  shade?: number;
  /** Pattern drawn inside the shape, under its shadow (a belly, scales, spots…). */
  children?: ReactNode;
  outlineWidth?: number;
  /** Outline when it is not the whole shape, for a part that melts into another one. */
  outline?: string;
  transform?: string;
  part?: string;
};

const SHADE_OPACITY = 0.2;
/** Far larger than any drawing: with the shape cut out of it, only the shadow is left. */
const EVERYWHERE = "M-400,-400H400V400H-400Z";

/**
 * A shape of the species drawings, in flat colors with some volume: its color, its pattern, a
 * darker crescent over both, then a thin outline in the palette's dark tone.
 */
export default function SoftShape({
  d,
  fill,
  palette,
  shade = 6,
  children,
  outlineWidth = 2.6,
  outline = d,
  transform,
  part,
}: SoftShapeProps) {
  const clipId = useId();
  return (
    <g data-part={part} transform={transform}>
      <path d={d} fill={fill} />
      {(shade > 0 || children) && (
        <>
          <clipPath id={clipId}>
            <path d={d} />
          </clipPath>
          <g clipPath={`url(#${clipId})`}>
            {children}
            {shade > 0 && (
              <path
                d={`${EVERYWHERE} ${d}`}
                fill={palette.dark}
                fillRule="evenodd"
                opacity={SHADE_OPACITY}
                transform={`translate(${-shade} ${-shade * 0.8})`}
              />
            )}
          </g>
        </>
      )}
      <path
        d={outline}
        fill="none"
        stroke={palette.dark}
        strokeWidth={outlineWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </g>
  );
}
