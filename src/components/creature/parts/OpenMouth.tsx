import type { ReactNode } from "react";
import { INK } from "../drawing";

type OpenMouthProps = {
  /** Height of the corners of the mouth and half its width. */
  y: number;
  halfWidth: number;
  /** Fangs or anything else drawn over the mouth. */
  children?: ReactNode;
};

/** A happy open mouth: a dark half-moon, flat on top, round below. */
export default function OpenMouth({ y, halfWidth: w, children }: OpenMouthProps) {
  return (
    <g data-part="mouth">
      <path
        d={`M${-w},${y} Q0,${y + w * 1.4} ${w},${y} Q0,${y + w * 0.4} ${-w},${y}Z`}
        fill={INK}
      />
      {children}
    </g>
  );
}
