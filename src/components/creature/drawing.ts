/**
 * Geometry shared by the creature drawings: SVG paths built from a few numbers.
 * Part of the creature's look, not game values.
 */

/** Colors of the creature that do not depend on the palette. */
export const INK = "#2c2c2a";
export const CHEEK = "#e5636b";
export const WHITE = "#ffffff";

/** Drawing size of each stage. The bodies are drawn at their own size: this fits them in the frame. */
export const STAGE_SCALE = {
  egg: 0.85,
  baby: 0.66,
  small: 0.74,
  big: 0.84,
  adult: 0.9,
} as const;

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

export type Spikes = {
  /** Center and radii of the ellipse the spikes grow around. */
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Where spikes start and end, as multiples of the radii (inner below 1 hides the base). */
  inner: number;
  outer: number;
  /** Arc covered, in degrees: 0 points right, 90 down, 270 up. */
  from: number;
  to: number;
  count: number;
};

/**
 * Spiky mane: `count` spikes around an ellipse, from angle `from` to `to`, all leaning the same
 * way. The shape is closed through the center, so it can sit behind a head or a body.
 */
export function spikesPath({ cx, cy, rx, ry, inner, outer, from, to, count }: Spikes): string {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError(`A mane needs a whole number of spikes, 1 or more: ${count}`);
  }
  if (!(inner < outer)) throw new RangeError(`Spikes must point outwards: ${inner} to ${outer}`);
  const at = (degrees: number, k: number) => {
    const angle = (degrees * Math.PI) / 180;
    return `${round(cx + rx * k * Math.cos(angle))},${round(cy + ry * k * Math.sin(angle))}`;
  };
  const step = (to - from) / count;
  const middle = (inner + outer) / 2;
  let path = `M${cx},${cy} L${at(from, inner)}`;
  for (let index = 0; index < count; index++) {
    const start = from + index * step;
    path +=
      ` Q${at(start + step * 0.25, middle)} ${at(start + step * 0.75, outer)}` +
      ` Q${at(start + step * 0.85, middle)} ${at(start + step, inner)}`;
  }
  return `${path}Z`;
}
