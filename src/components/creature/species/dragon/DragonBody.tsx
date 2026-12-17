import { ellipsePath, INK, round, SIDES } from "../../drawing";
import Cheeks from "../../parts/Cheeks";
import ClosedEyes from "../../parts/ClosedEyes";
import SleepingPose, { type SleepShape } from "../../parts/SleepingPose";
import SoftHead from "../../parts/SoftHead";
import SoftShape from "../../parts/SoftShape";
import SparklingEyes from "../../parts/SparklingEyes";
import type { BodyProps, Head, HatchedStageId } from "../types";

type Shape = {
  /** Height of the middle of the head, its half width and half height. */
  headY: number;
  headRx: number;
  headRy: number;
  /** Half widths of the neck, of the shoulders (and their height) and of the hips. */
  neck: number;
  shoulders: number;
  shouldersY: number;
  hip: number;
  /** Height of the thighs and half length of the feet. */
  thigh: number;
  foot: number;
  arm: { rx: number; ry: number };
  eye: { rx: number; ry: number; lash: number };
  /** Number of scale lines down the belly. */
  plates: number;
  /** Height of the horns. The baby has none. */
  horns?: number;
  earFins: number;
  crest: { d: string; scale: number };
  tail: string;
  /** Crest along the tail: place and angle of each point. */
  tailCrest?: { scale: number; points: readonly { x: number; y: number; angle: number }[] };
};

const YOUNG_CREST = "M-7,4 C-6,-6 -3,-12 2,-16 C6,-10 7,-4 7,4 Q0,9 -7,4Z";
const FULL_CREST =
  "M-13,5 C-15,-3 -14,-8 -11,-13 C-8,-9 -6,-7 -5,-5 C-5,-13 -3,-19 1,-24 C5,-18 6,-12 6,-5 C8,-7 10,-10 12,-13 C15,-7 15,-2 13,5 Q0,16 -13,5Z";
const TAIL_POINT = "M-10,6 Q-5,-3 -3,-14 Q5,-6 10,6Z";

const SHAPES: Record<HatchedStageId, Shape> = {
  baby: {
    headY: -70,
    headRx: 41,
    headRy: 34,
    neck: 15,
    shoulders: 18,
    shouldersY: -36,
    hip: 24,
    thigh: 13,
    foot: 10,
    arm: { rx: 5, ry: 9 },
    eye: { rx: 8.5, ry: 10.5, lash: 0 },
    plates: 0,
    earFins: 0.55,
    crest: { d: YOUNG_CREST, scale: 0.75 },
    tail: "M14,-18 C32,-8 46,-14 50,-30 C40,-28 30,-30 18,-32Z",
  },
  small: {
    headY: -94,
    headRx: 39,
    headRy: 33,
    neck: 12,
    shoulders: 18,
    shouldersY: -52,
    hip: 25,
    thigh: 17,
    foot: 10,
    arm: { rx: 5, ry: 12 },
    eye: { rx: 8.2, ry: 10.5, lash: 0 },
    plates: 2,
    horns: 16,
    earFins: 0.75,
    crest: { d: YOUNG_CREST, scale: 0.9 },
    tail: "M16,-16 C46,0 74,-18 70,-54 C62,-34 44,-28 20,-34Z",
  },
  big: {
    headY: -126,
    headRx: 37,
    headRy: 32,
    neck: 11,
    shoulders: 21,
    shouldersY: -74,
    hip: 30,
    thigh: 24,
    foot: 11.5,
    arm: { rx: 5.4, ry: 16 },
    eye: { rx: 7.8, ry: 10, lash: 2 },
    plates: 4,
    horns: 30,
    earFins: 1,
    crest: { d: FULL_CREST, scale: 1.05 },
    tail: "M18,-18 C62,4 100,-22 92,-78 C84,-48 58,-32 22,-42Z",
    tailCrest: {
      scale: 0.95,
      points: [
        { x: 82, y: -26, angle: 128 },
        { x: 91, y: -48, angle: 102 },
      ],
    },
  },
  adult: {
    headY: -160,
    headRx: 36,
    headRy: 31,
    neck: 11,
    shoulders: 25,
    shouldersY: -96,
    hip: 36,
    thigh: 31,
    foot: 13,
    arm: { rx: 6, ry: 20 },
    eye: { rx: 7.6, ry: 9.8, lash: 3.5 },
    plates: 6,
    horns: 46,
    earFins: 1.25,
    crest: { d: FULL_CREST, scale: 1.2 },
    tail: "M18,-16 C70,14 128,-14 116,-76 C112,-98 98,-108 84,-122 C86,-104 94,-88 90,-70 C84,-42 52,-36 22,-52Z",
    tailCrest: {
      scale: 1.15,
      points: [
        { x: 101, y: -19, angle: 135 },
        { x: 114, y: -43, angle: 106 },
        { x: 115, y: -72, angle: 80 },
      ],
    },
  },
};

const hipsHeight = ({ thigh }: Shape) => round(-thigh * 1.35);

/** Long neck and pear-shaped body in one outline. `top` is where the neck goes under the head. */
function bodyPath(shape: Shape, top: number) {
  const { neck, shoulders, shouldersY: y, hip } = shape;
  const throat = round((top + y) / 2);
  const hips = hipsHeight(shape);
  return (
    `M${-neck},${top} C${-neck},${throat} ${-shoulders},${y - 10} ${-shoulders},${y}` +
    ` C${-shoulders},${y + 14} ${-hip},${hips - 18} ${-hip},${hips} C${-hip},-8 ${-hip / 2},-5 0,-5` +
    ` C${hip / 2},-5 ${hip},-8 ${hip},${hips} C${hip},${hips - 18} ${shoulders},${y + 14} ${shoulders},${y}` +
    ` C${shoulders},${y - 10} ${neck},${throat} ${neck},${top}Z`
  );
}

/** Light belly from the throat to the hips, and its scale lines, wider towards the hips. */
function bellyPaths(shape: Shape, top: number) {
  const { neck, hip, shouldersY, headY, headRy, plates } = shape;
  const narrow = round(neck * 0.62);
  const wide = round(hip * 0.62);
  const hips = hipsHeight(shape);
  const first = headY + headRy + 8;
  const last = -16;
  return {
    belly:
      `M${-narrow},${top} C${-narrow},${shouldersY} ${-wide},${hips - 20} ${-wide},${hips}` +
      ` C${-wide},-11 ${wide},-11 ${wide},${hips} C${wide},${hips - 20} ${narrow},${shouldersY} ${narrow},${top}Z`,
    lines: Array.from({ length: plates }, (_, index) => {
      const t = (index + 0.5) / plates;
      const y = round(first + (last - first) * t);
      const half = round((narrow + (wide - narrow) * Math.min(1, t * 1.3)) * 0.7);
      return `M${-half},${y} Q0,${y + 4} ${half},${y}`;
    }).join(" "),
  };
}

function hornPath({ headY, headRx, headRy }: Shape, side: 1 | -1, height: number) {
  const at = (dx: number, dy: number) =>
    `${round((headRx * 0.42 + dx) * side)},${round(headY - headRy * 0.8 + dy)}`;
  return (
    `M${at(-6, 4)} C${at(-4, -height * 0.6)} ${at(height * 0.1, -height * 0.8)} ${at(height * 0.45, -height)}` +
    ` C${at(height * 0.3, -height * 0.5)} ${at(8, -height * 0.3)} ${at(8, 8)}Z`
  );
}

/** Ear shaped like a fan, with three ribs. */
function earFinPaths({ headY, headRx, earFins }: Shape, side: 1 | -1) {
  const at = (dx: number, dy: number) =>
    `${round((headRx * 0.86 + dx * earFins) * side)},${round(headY - 2 + dy * earFins)}`;
  return {
    fin:
      `M${at(-6, -12)} Q${at(12, -22)} ${at(30, -24)} Q${at(25, -14)} ${at(22, -10)}` +
      ` Q${at(28, -8)} ${at(31, -3)} Q${at(22, 0)} ${at(17, 3)}` +
      ` Q${at(20, 7)} ${at(20, 12)} Q${at(6, 14)} ${at(-6, 10)}Z`,
    ribs: `M${at(2, -7)} L${at(20, -17)} M${at(3, -2)} L${at(21, -4)} M${at(3, 4)} L${at(13, 7)}`,
  };
}

/** The head at each stage, from the measures of the body. */
const headOf = ({ headY, headRx, headRy }: Shape): Head => ({
  cx: 0,
  cy: headY,
  rx: headRx,
  ry: headRy,
  eyes: { y: round(headY + headRy * 0.1), gap: headRx * 0.47 },
});

/** The dragon asleep (US-41): crests on its back, a crescent tail, fins at its tip once older. */
const SLEEP: Record<HatchedStageId, SleepShape> = {
  baby: {
    len: 26,
    h: 29,
    thigh: 11,
    paw: [8, 5],
    tail: 34,
    tailBase: 11,
    marks: 2,
    markSize: 0.7,
    fins: 0,
  },
  small: {
    len: 46,
    h: 35,
    thigh: 12.5,
    paw: [9, 5.5],
    tail: 48,
    tailBase: 13,
    marks: 3,
    markSize: 0.85,
    fins: 0,
  },
  big: {
    len: 70,
    h: 43,
    thigh: 15,
    paw: [10, 6],
    tail: 66,
    tailBase: 16,
    marks: 4,
    markSize: 1,
    fins: 2,
  },
  adult: {
    len: 94,
    h: 51,
    thigh: 18,
    paw: [11, 6.5],
    tail: 86,
    tailBase: 19,
    marks: 5,
    markSize: 1.15,
    fins: 3,
  },
};

export const DRAGON_HEADS: Record<HatchedStageId, Head> = {
  baby: headOf(SHAPES.baby),
  small: headOf(SHAPES.small),
  big: headOf(SHAPES.big),
  adult: headOf(SHAPES.adult),
};

/** The dragon, standing, at each stage after the egg. */
export default function DragonBody({ palette, stage, outfit, asleep = false }: BodyProps) {
  const shape = SHAPES[stage];
  const { headY, headRx, headRy, hip, thigh, foot, arm, eye, horns, crest, tailCrest } = shape;
  const { body, dark, light } = palette;
  const neckTop = round(headY + headRy * 0.5);
  const legX = round(hip * 0.72);
  const { belly, lines } = bellyPaths(shape, neckTop);
  const mouthY = round(headY + headRy * 0.62);
  // Short horns would disappear under a hat: they go through it.
  const hornsOverHat = stage === "small" && outfit.hat !== null;
  const hornParts = horns && (
    <g data-part="horns">
      {SIDES.map((side) => (
        <SoftShape key={side} d={hornPath(shape, side, horns)} fill={light} palette={palette} />
      ))}
    </g>
  );
  const eyes = asleep ? (
    <ClosedEyes {...DRAGON_HEADS[stage].eyes} rx={eye.rx} lashes={eye.lash > 0 ? 2 : 1} />
  ) : (
    <SparklingEyes palette={palette} {...DRAGON_HEADS[stage].eyes} {...eye} />
  );
  const behindHead = (
    <>
      {!hornsOverHat && hornParts}
      <g data-part="ears">
        {SIDES.map((side) => {
          const { fin, ribs } = earFinPaths(shape, side);
          return (
            <g key={side}>
              <SoftShape d={fin} fill={dark} palette={palette} shade={0} outlineWidth={1.5} />
              <path
                d={ribs}
                fill="none"
                stroke={body}
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.7"
              />
            </g>
          );
        })}
      </g>
    </>
  );
  const face = (
    <>
      <SoftHead palette={palette} cy={headY} rx={headRx} ry={headRy} />
      {!outfit.hat && (
        <SoftShape
          part="crest"
          d={crest.d}
          fill={dark}
          palette={palette}
          shade={0}
          outlineWidth={1.5}
          transform={`translate(0 ${headY - headRy}) scale(${crest.scale})`}
        />
      )}
      {eyes}
      <Cheeks
        x={round(headRx * 0.74)}
        y={round(headY + headRy * 0.5)}
        rx={round(headRx * 0.14)}
        opacity={0.45}
      />
      <g data-part="mouth">
        {SIDES.map((side) => (
          <circle
            key={side}
            cx={2.6 * side}
            cy={round(headY + headRy * 0.47)}
            r="1.2"
            fill={dark}
          />
        ))}
        <path
          d={`M-6,${mouthY} Q0,${mouthY + 2.5} 6,${mouthY} Q0,${mouthY + 10} -6,${mouthY}Z`}
          fill={INK}
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </g>
      {outfit.hat}
      {hornsOverHat && hornParts}
      {outfit.face}
    </>
  );
  if (asleep)
    return (
      <g data-part="creature">
        <SleepingPose
          species="dragon"
          palette={palette}
          shape={SLEEP[stage]}
          head={DRAGON_HEADS[stage]}
        >
          {behindHead}
          {face}
        </SleepingPose>
      </g>
    );
  return (
    <g data-part="creature">
      {tailCrest && (
        <g data-part="tail-crest">
          {tailCrest.points.map(({ x, y, angle }) => (
            <SoftShape
              key={angle}
              d={TAIL_POINT}
              fill={dark}
              palette={palette}
              shade={0}
              outlineWidth={1.5}
              transform={`translate(${x} ${y}) rotate(${angle}) scale(${tailCrest.scale})`}
            />
          ))}
        </g>
      )}
      <SoftShape part="tail" d={shape.tail} fill={body} palette={palette} />
      {behindHead}
      <g data-part="feet">
        {SIDES.map((side) => {
          const x = (dx: number) => round((legX + dx) * side);
          return (
            <g key={side}>
              <SoftShape
                d={ellipsePath(legX * side, -thigh, round(hip / 2), round(thigh * 0.95))}
                fill={body}
                palette={palette}
              />
              <SoftShape
                d={`M${x(-foot * 0.8)},0 C${x(-foot)},-12 ${x(foot)},-12 ${x(foot * 1.15)},0Z`}
                fill={body}
                palette={palette}
              />
            </g>
          );
        })}
      </g>
      <SoftShape part="body" d={bodyPath(shape, neckTop)} fill={body} palette={palette}>
        <path data-part="belly" d={belly} fill={light} />
        {lines && (
          <path
            d={lines}
            fill="none"
            stroke={dark}
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.28"
          />
        )}
      </SoftShape>
      <g data-part="arms">
        {SIDES.map((side) => (
          <SoftShape
            key={side}
            d={ellipsePath(0, 0, arm.rx, arm.ry)}
            fill={body}
            palette={palette}
            transform={`translate(${(shape.shoulders + 1) * side} ${shape.shouldersY + arm.ry * 0.75}) rotate(${-22 * side})`}
          />
        ))}
      </g>
      {outfit.neck}
      {face}
    </g>
  );
}
