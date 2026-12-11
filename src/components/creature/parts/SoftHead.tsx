import type { ReactNode } from "react";
import type { Palette } from "@/config/game";
import { ellipsePath, facePath, round } from "../drawing";
import Shine from "./Shine";
import SoftShape from "./SoftShape";

type SoftHeadProps = {
  palette: Palette;
  cx?: number;
  cy: number;
  /** Half width and half height. */
  rx: number;
  ry: number;
  /** Markings drawn on the head. */
  children?: ReactNode;
};

/** Head of a species: a soft face with a light muzzle and a shine, without its features. */
export default function SoftHead({ palette, cx = 0, cy, rx, ry, children }: SoftHeadProps) {
  return (
    <SoftShape part="head" d={facePath(cx, cy, rx, ry)} fill={palette.body} palette={palette}>
      <path
        d={ellipsePath(cx, round(cy + ry * 0.88), round(rx * 0.6), round(ry * 0.5))}
        fill={palette.light}
      />
      <Shine
        cx={round(cx - rx * 0.52)}
        cy={round(cy - ry * 0.52)}
        rx={round(rx * 0.2)}
        ry={round(ry * 0.12)}
        rotate={-30}
      />
      {children}
    </SoftShape>
  );
}
