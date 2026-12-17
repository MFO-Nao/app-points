import { ellipsePath, round, SIDES } from "../../drawing";
import Cheeks from "../../parts/Cheeks";
import Muzzle from "../../parts/Muzzle";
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
  /** Half widths of the neck and of the shoulders. */
  neck: number;
  shoulders: number;
  /** Distance of the haunches from the middle, and their size. */
  hip: number;
  haunch: number;
  /** Distance of the front legs from the middle, and their half width. */
  leg: number;
  legWidth: number;
  /** Ears: width, height and how far the tip leans outwards. */
  ear: { width: number; height: number; lean: number };
  eye: { rx: number; ry: number; lash: number };
  tuft: number;
  tail: string;
  /** Hair lines along the tail. */
  strands?: string;
  /** How far the cheek fur stands out. The young have none. */
  cheekFur?: number;
};

const SHAPES: Record<HatchedStageId, Shape> = {
  baby: {
    headY: -64,
    headRx: 42,
    headRy: 35,
    neck: 16,
    shoulders: 22,
    hip: 21,
    haunch: 12,
    leg: 7.5,
    legWidth: 7,
    ear: { width: 22, height: 26, lean: 9 },
    eye: { rx: 8.5, ry: 10.5, lash: 0 },
    tuft: 0.7,
    tail: "M14,-8 C34,0 50,-10 47,-26 C45,-38 34,-38 31,-28 C29,-20 22,-18 14,-20Z",
  },
  small: {
    headY: -88,
    headRx: 41,
    headRy: 34,
    neck: 13,
    shoulders: 22,
    hip: 22,
    haunch: 16,
    leg: 8,
    legWidth: 7,
    ear: { width: 23, height: 38, lean: 13 },
    eye: { rx: 8.2, ry: 10.5, lash: 0 },
    tuft: 0.9,
    tail: "M18,-8 C48,2 74,-14 72,-44 C71,-62 58,-70 50,-62 C56,-50 46,-30 20,-26Z",
    strands: "M34,-12 C52,-16 62,-30 61,-48",
  },
  big: {
    headY: -118,
    headRx: 39,
    headRy: 33,
    neck: 13,
    shoulders: 25,
    hip: 25,
    haunch: 21,
    leg: 8.5,
    legWidth: 7.5,
    ear: { width: 23, height: 47, lean: 16 },
    eye: { rx: 7.8, ry: 10, lash: 2 },
    tuft: 1.05,
    tail: "M20,-8 C62,6 98,-20 94,-66 C92,-92 76,-108 58,-104 C72,-90 68,-66 54,-50 C44,-38 32,-32 22,-30Z",
    strands: "M40,-12 C66,-18 82,-42 80,-74",
    cheekFur: 2,
  },
  adult: {
    headY: -150,
    headRx: 38,
    headRy: 33,
    neck: 14,
    shoulders: 29,
    hip: 28,
    haunch: 26,
    leg: 9.5,
    legWidth: 8.5,
    ear: { width: 23, height: 56, lean: 20 },
    eye: { rx: 7.6, ry: 9.8, lash: 3.5 },
    tuft: 1.25,
    tail: "M22,-8 C76,10 122,-26 118,-84 C115,-124 92,-148 62,-146 C84,-130 88,-102 72,-78 C58,-56 40,-42 24,-36Z",
    strands: "M46,-12 C80,-20 104,-54 99,-98 M50,-26 C76,-40 92,-68 88,-104",
    cheekFur: 3,
  },
};

const TUFT =
  "M-9,5 C-12,-8 -2,-20 12,-18 C7,-14 7,-11 9,-8 C14,-10 19,-8 21,-4 C14,-3 12,4 7,10 C5,5 2,4 0,12 C-3,7 -6,6 -9,5Z";

/** Neck, chest and front legs in one outline. `top` is where the neck goes under the head. */
function bodyPath({ neck, shoulders, leg, legWidth }: Shape, top: number) {
  const foot = leg + legWidth;
  const [throat, chest, heart, elbow, knee] = [0.84, 0.8, 0.6, 0.42, 0.34].map((k) =>
    round(top * k),
  );
  return (
    `M${-neck},${top} C${-neck},${throat} ${-shoulders},${chest} ${-shoulders},${heart}` +
    ` C${-shoulders},${elbow} ${-foot - 1},${knee} ${-foot},-4 L${foot},-4` +
    ` C${foot + 1},${knee} ${shoulders},${elbow} ${shoulders},${heart}` +
    ` C${shoulders},${chest} ${neck},${throat} ${neck},${top}Z`
  );
}

/** Light chest: a smooth oval on the baby, ending in locks of fur later. */
function chestPath({ neck, shoulders }: Shape, top: number, locks: boolean) {
  const half = shoulders * 0.72;
  if (!locks) return ellipsePath(0, round(top * 0.62), round(half * 0.8), round(-top * 0.2));
  const bottom = top * 0.5;
  const x = (k: number) => round(half * k);
  const y = (dy: number) => round(bottom + dy);
  const collar = round(neck * 0.85);
  return (
    `M${-collar},${top} C${x(-1)},${top + 12} ${x(-1)},${y(-14)} ${x(-0.75)},${y(-4)}` +
    ` L${x(-0.45)},${y(-7)} L${x(-0.3)},${y(6)} L0,${y(1)} L${x(0.3)},${y(6)} L${x(0.45)},${y(-7)} L${x(0.75)},${y(-4)}` +
    ` C${x(1)},${y(-14)} ${x(1)},${top + 12} ${collar},${top}Z`
  );
}

/** Pointed ear leaning outwards. `width` and `height` are shares of the ear, for its light inside. */
function earPath(shape: Shape, side: 1 | -1, width = 1, height = 1) {
  const { ear, headRx, headRy, headY } = shape;
  const w = ear.width * width;
  const h = ear.height * height;
  const at = (dx: number, dy: number) =>
    `${round((headRx * 0.6 + dx) * side)},${round(headY - headRy * 0.62 + dy)}`;
  return (
    `M${at(-w * 0.5, (width - 1) * 6)} C${at(-w * 0.35, -h * 0.55)} ${at(ear.lean * 0.6, -h * 0.92)} ${at(ear.lean, -h)}` +
    ` C${at(ear.lean + w * 0.35, -h * 0.6)} ${at(w * 0.75, -ear.height * 0.25)} ${at(w * 0.6, 6 * width)}Z`
  );
}

/** Two locks of fur on each cheek. */
function cheekFurPath({ headY, headRx, headRy }: Shape, side: 1 | -1, fur: number) {
  const at = (x: number, dy: number) => `${round(x * side)},${round(headY + dy)}`;
  return (
    `M${at(headRx * 0.8, -2)} Q${at(headRx + 4, 8)} ${at(headRx + 6 + fur * 2, 13)}` +
    ` Q${at(headRx + 2, 17)} ${at(headRx * 0.9, 18)} Q${at(headRx * 0.95, 23)} ${at(headRx - 1 + fur, 27)}` +
    ` Q${at(headRx * 0.7, 27)} ${at(headRx * 0.5, headRy * 0.75)}Z`
  );
}

/** The head at each stage, from the measures of the body. */
const headOf = ({ headY, headRx, headRy }: Shape): Head => ({
  cx: 0,
  cy: headY,
  rx: headRx,
  ry: headRy,
  eyes: { y: round(headY + headRy * 0.08), gap: headRx * 0.46 },
});

/** The feline asleep (US-41): a smooth back, a long thick tail curling at its tip. */
const SLEEP: Record<HatchedStageId, SleepShape> = {
  baby: { len: 26, h: 28, thigh: 10.5, paw: [9, 5.2], tail: 44, tailBase: 10 },
  small: { len: 44, h: 33, thigh: 12, paw: [9.5, 5.5], tail: 58, tailBase: 11.5 },
  big: { len: 66, h: 40, thigh: 14.5, paw: [10.5, 6], tail: 76, tailBase: 13 },
  adult: { len: 88, h: 47, thigh: 17, paw: [11.5, 6.5], tail: 94, tailBase: 14.5 },
};

export const FELINE_HEADS: Record<HatchedStageId, Head> = {
  baby: headOf(SHAPES.baby),
  small: headOf(SHAPES.small),
  big: headOf(SHAPES.big),
  adult: headOf(SHAPES.adult),
};

/** The feline, sitting, at each stage after the egg. */
export default function FelineBody({ palette, stage, outfit, asleep = false }: BodyProps) {
  const shape = SHAPES[stage];
  const { headY, headRx, headRy, hip, haunch, leg, legWidth, eye, tuft, cheekFur } = shape;
  const { body, dark, light } = palette;
  const neckTop = round(headY + headRy * 0.55);
  const eyes = asleep ? (
    <ClosedEyes {...FELINE_HEADS[stage].eyes} rx={eye.rx} lashes={eye.lash > 0 ? 2 : 1} />
  ) : (
    <SparklingEyes palette={palette} {...FELINE_HEADS[stage].eyes} {...eye} />
  );
  const behindHead = (
    <>
      <g data-part="ears">
        {SIDES.map((side) => (
          <g key={side}>
            <SoftShape d={earPath(shape, side)} fill={body} palette={palette} />
            <path d={earPath(shape, side, 0.55, 0.82)} fill={light} />
          </g>
        ))}
      </g>
      {cheekFur && (
        <g data-part="cheek-fur">
          {SIDES.map((side) => (
            <SoftShape
              key={side}
              d={cheekFurPath(shape, side, cheekFur)}
              fill={body}
              palette={palette}
              shade={0}
            />
          ))}
        </g>
      )}
    </>
  );
  const face = (
    <>
      <SoftHead palette={palette} cy={headY} rx={headRx} ry={headRy} />
      {!outfit.hat && (
        <SoftShape
          part="tuft"
          d={TUFT}
          fill={dark}
          palette={palette}
          shade={0}
          outlineWidth={1.5}
          transform={`translate(0 ${headY - headRy}) scale(${tuft})`}
        />
      )}
      {eyes}
      <Cheeks
        x={round(headRx * 0.72)}
        y={round(headY + headRy * 0.48)}
        rx={round(headRx * 0.14)}
        opacity={0.45}
      />
      <Muzzle y={round(headY + headRy * 0.62)} width={5.5} />
      {outfit.hat}
      {outfit.face}
    </>
  );
  if (asleep)
    return (
      <g data-part="creature">
        <SleepingPose
          species="feline"
          palette={palette}
          shape={SLEEP[stage]}
          head={FELINE_HEADS[stage]}
        >
          {behindHead}
          {face}
        </SleepingPose>
      </g>
    );
  return (
    <g data-part="creature">
      <SoftShape part="tail" d={shape.tail} fill={body} palette={palette} shade={7} />
      {shape.strands && (
        <path
          d={shape.strands}
          fill="none"
          stroke={dark}
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.4"
        />
      )}
      <g data-part="feet">
        {SIDES.map((side) => (
          <g key={side}>
            <SoftShape
              d={ellipsePath(
                hip * side,
                round(-haunch * 1.05),
                round(haunch * 0.85),
                round(haunch * 1.05),
              )}
              fill={body}
              palette={palette}
            />
            <SoftShape
              d={ellipsePath((hip + 5) * side, -5, round(haunch * 0.62), 5.5)}
              fill={body}
              palette={palette}
            />
          </g>
        ))}
      </g>
      <SoftShape part="body" d={bodyPath(shape, neckTop)} fill={body} palette={palette} />
      <path
        d={`M0,${round(neckTop * 0.36)} L0,-5`}
        fill="none"
        stroke={dark}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {SIDES.map((side) => (
        <SoftShape
          key={side}
          d={ellipsePath(leg * side, -4.5, round(legWidth * 1.35), 5.5)}
          fill={body}
          palette={palette}
        />
      ))}
      <path data-part="chest" d={chestPath(shape, neckTop, stage !== "baby")} fill={light} />
      {outfit.neck}
      {behindHead}
      {face}
    </g>
  );
}
