/**
 * Geometry shared by the creature drawings: SVG paths built from a few numbers.
 * Part of the creature's look, not game values.
 */

/** Colors of the creature that do not depend on the palette. */
export const INK = "#2c2c2a";
export const CHEEK = "#e5636b";
export const WHITE = "#ffffff";

/** The shadow on the ground. */
export const SHADOW = "#888780";

/** Half-width of the shadow on the ground, before the stage scale. */
export const SHADOW_HALF_WIDTH = 52;

/** Left then right, for the parts drawn on both sides. */
export const SIDES = [-1, 1] as const;

/** Keeps the paths short: a tenth of a unit is not visible. */
export const round = (value: number) => Math.round(value * 10) / 10;

/** Closed path of an ellipse, so it can be clipped, shaded and outlined like any other shape. */
export function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${2 * rx},0 a${rx},${ry} 0 1,0 ${-2 * rx},0Z`;
}

/** Closed path of a face: round skull, full cheeks, small chin. `rx` and `ry` are its half sizes. */
export function facePath(cx: number, cy: number, rx: number, ry: number): string {
  const half = (side: 1 | -1) => ({
    skull: round(cx + side * rx * 0.62),
    edge: round(cx + side * rx),
    jaw: round(cx + side * rx * 0.45),
  });
  const [right, left] = [half(1), half(-1)];
  const [top, temple, cheek, jowl, chin] = [-1, -0.5, 0.12, 0.68, 1].map((k) => round(cy + ry * k));
  return (
    `M${cx},${top} C${right.skull},${top} ${right.edge},${temple} ${right.edge},${cheek}` +
    ` C${right.edge},${jowl} ${right.jaw},${chin} ${cx},${chin}` +
    ` C${left.jaw},${chin} ${left.edge},${jowl} ${left.edge},${cheek}` +
    ` C${left.edge},${temple} ${left.skull},${top} ${cx},${top}Z`
  );
}
