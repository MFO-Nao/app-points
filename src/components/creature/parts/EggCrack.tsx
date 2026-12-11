import type { Palette } from "@/config/game";
import { INK, round } from "../drawing";

type EggCrackProps = {
  palette: Palette;
  /** Height of the crack and its half-width: it stays inside the shell. */
  y: number;
  halfWidth: number;
};

/** Zigzag, from left to right: share of the half-width, then distance below `y`. */
const ZIGZAG = [
  [-1, 3],
  [-0.62, 11],
  [-0.3, 0],
  [0.02, 13],
  [0.34, 1],
  [0.64, 11],
  [1, 2],
] as const;

/** Crack across the top of an egg about to hatch, on a light edge so it shows on any pattern. */
export default function EggCrack({ palette, y, halfWidth }: EggCrackProps) {
  const d = `M${ZIGZAG.map(([k, dy]) => `${round(halfWidth * k)},${y + dy}`).join(" L")}`;
  return (
    <g data-part="egg-crack" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} stroke={palette.light} strokeWidth="8" />
      <path d={d} stroke={INK} strokeWidth="3" />
    </g>
  );
}
