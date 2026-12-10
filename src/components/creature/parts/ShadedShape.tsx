import { useId, type ReactNode } from "react";
import type { Palette } from "@/config/game";

type ShadedShapeProps = {
  /** Closed SVG path of the shape. */
  d: string;
  fill: string;
  palette: Palette;
  /** Darker crescent on the bottom right, as if lit from the top left. */
  shade?: boolean;
  /** Drawn inside the shape, on top of its shading (a shine, a pattern…). */
  children?: ReactNode;
  outlineWidth?: number;
  transform?: string;
  part?: string;
};

/** How far the lit part is moved towards the light: what is left uncovered is the shadow. */
const LIGHT_OFFSET = "translate(-9 -8)";
const SHADE_OPACITY = 0.22;

/**
 * A creature shape in flat colors with some volume: its color, a darker crescent where the light
 * does not reach, what it holds (clipped to it), then an outline in the palette's dark tone.
 */
export default function ShadedShape({
  d,
  fill,
  palette,
  shade = true,
  children,
  outlineWidth = 3.5,
  transform,
  part,
}: ShadedShapeProps) {
  const clipId = useId();
  return (
    <g data-part={part} transform={transform}>
      <clipPath id={clipId}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={fill} />
      {(shade || children) && (
        <g clipPath={`url(#${clipId})`}>
          {shade && (
            <>
              <path d={d} fill={palette.dark} opacity={SHADE_OPACITY} />
              <path d={d} fill={fill} transform={LIGHT_OFFSET} />
            </>
          )}
          {children}
        </g>
      )}
      <path
        d={d}
        fill="none"
        stroke={palette.dark}
        strokeWidth={outlineWidth}
        strokeLinejoin="round"
      />
    </g>
  );
}
