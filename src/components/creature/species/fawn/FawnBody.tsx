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
  /** Middle of the body: the head sits on the left, the tail on the right. */
  middle: number;
  /** Length of the legs and their half width, length and height of the body. */
  legs: number;
  legWidth: number;
  length: number;
  height: number;
  /** Length and half width of the neck. */
  neck: number;
  neckWidth: number;
  headRx: number;
  headRy: number;
  ear: number;
  eye: { rx: number; ry: number; lash: number };
  /** Number, then size, of the spots on the back. */
  spots: number;
  spotSize: number;
  /** How much longer the tail is than the baby's. */
  tail: number;
  tuft: number;
  /** Light locks under the neck. The baby has none. */
  bib: boolean;
  /** One antler, the right one, from its base. The baby has none. */
  antler?: string;
};

const SHAPES: Record<HatchedStageId, Shape> = {
  baby: {
    middle: 3,
    legs: 22,
    legWidth: 7,
    length: 44,
    height: 28,
    neck: 20,
    neckWidth: 12,
    headRx: 37,
    headRy: 32,
    ear: 0.75,
    eye: { rx: 8.2, ry: 10, lash: 0 },
    spots: 3,
    spotSize: 3,
    tail: 0,
    tuft: 0.75,
    bib: false,
  },
  small: {
    middle: 4,
    legs: 36,
    legWidth: 7.5,
    length: 54,
    height: 30,
    neck: 32,
    neckWidth: 10,
    headRx: 35,
    headRy: 31,
    ear: 0.9,
    eye: { rx: 7.8, ry: 10, lash: 0 },
    spots: 6,
    spotSize: 3.3,
    tail: 3,
    tuft: 0.75,
    bib: true,
    antler: "M0,0 C0,-8 3,-14 8,-19",
  },
  big: {
    middle: 5,
    legs: 50,
    legWidth: 8.5,
    length: 68,
    height: 34,
    neck: 42,
    neckWidth: 10.5,
    headRx: 33,
    headRy: 30,
    ear: 1,
    eye: { rx: 7.4, ry: 9.6, lash: 2 },
    spots: 6,
    spotSize: 3.6,
    tail: 6,
    tuft: 0.9,
    bib: true,
    antler: "M0,0 C-2,-14 4,-28 16,-38 M2,-16 C8,-19 13,-20 19,-19",
  },
  adult: {
    middle: 6,
    legs: 62,
    legWidth: 10,
    length: 82,
    height: 39,
    neck: 52,
    neckWidth: 12,
    headRx: 32,
    headRy: 30,
    ear: 1.05,
    eye: { rx: 7.2, ry: 9.4, lash: 3.5 },
    spots: 6,
    spotSize: 3.9,
    tail: 9,
    tuft: 1,
    bib: true,
    antler:
      "M0,0 C-6,-22 4,-46 26,-62 M-1,-18 C8,-22 16,-24 25,-22 M6,-38 C14,-42 24,-44 35,-42 M3,-32 C-2,-42 -3,-50 0,-58",
  },
};

/** Spots on the back, as shares of the body's length and height. */
const SPOTS = [
  [0.5, 0.25],
  [0.66, 0.18],
  [0.82, 0.26],
  [0.58, 0.46],
  [0.75, 0.44],
  [0.9, 0.5],
] as const;

/** Spots on the forehead: distance from the middle, then height as a share of the head. */
const FOREHEAD_SPOTS = [
  [-5, 0.62],
  [5, 0.62],
  [0, 0.4],
] as const;

const TUFT =
  "M-8,4 C-9,-6 -2,-14 9,-13 C5,-10 6,-7 8,-5 C11,-6 14,-5 15,-2 C10,0 8,4 4,8 C1,4 -4,5 -8,4Z";

const ANTLER_WIDTH = 5;
const ANTLER_OUTLINE = 2.3;

/** The main points of the drawing, from its measures. Heights are negative: the ground is at 0. */
function anchorsOf({ middle, legs, length, height, neck, legWidth }: Shape) {
  const front = middle - length / 2;
  const back = middle + length / 2;
  const top = -legs - height;
  return {
    front,
    back,
    top,
    belly: -legs,
    headX: front + 2,
    headY: top - neck,
    frontLeg: front + legWidth * 0.55,
    hindLeg: back - legWidth * 0.5,
    hoof: round(-5 - legs * 0.1),
  };
}

/** Neck, body and the two near legs in one outline. */
function bodyPath(shape: Shape) {
  const { legWidth: w, neck, neckWidth, height, length } = shape;
  const { front, back, top, belly, headX, headY, frontLeg, hindLeg } = anchorsOf(shape);
  const ankle = w * 0.6;
  const at = (x: number, y: number) => `${round(x)},${round(y)}`;
  const fore = (dx: number, y: number) => at(frontLeg + dx, y);
  const hind = (dx: number, y: number) => at(hindLeg + dx, y);
  return [
    // Down the chest and around the front leg.
    `M${at(headX - neckWidth, headY)}`,
    `C${at(headX - neckWidth, headY + neck * 0.62)} ${fore(-w - 5, top - 2)} ${fore(-w - 3, top + height * 0.5)}`,
    `C${fore(-w - 1, belly)} ${fore(-ankle, belly * 0.75)} ${fore(-ankle, -2)}`,
    `Q${fore(0, 1)} ${fore(ankle, -2)}`,
    `C${fore(ankle, belly * 0.6)} ${fore(w, belly * 0.9)} ${fore(w * 1.5, belly)}`,
    // Along the belly, then around the hind leg.
    `Q${at((frontLeg + hindLeg) / 2, belly - 3)} ${hind(-w * 1.9, belly - 4)}`,
    `C${hind(-w * 0.6, belly * 0.8)} ${hind(-ankle, belly * 0.6)} ${hind(-ankle, -2)}`,
    `Q${hind(0, 1)} ${hind(ankle, -2)}`,
    `C${hind(ankle, belly * 0.6)} ${hind(w * 0.9, belly * 0.8)} ${hind(w * 1.15, top + height * 0.55)}`,
    // Over the rump and back up the neck.
    `C${hind(w * 1.3, top + 3)} ${hind(-1, top - 2)} ${at(back - length * 0.3, top)}`,
    `C${at(front + length * 0.5, top + 3)} ${at(headX + neckWidth + 4, top)} ${at(headX + neckWidth, headY)}Z`,
  ].join(" ");
}

/** A leg on the far side, open at the top where it goes behind the body. */
function farLegPath(x: number, top: number, width: number) {
  const ankle = width * 0.62;
  const at = (dx: number, y: number) => `${round(x + dx)},${round(y)}`;
  return (
    `M${at(-width, top)} C${at(-width, top * 0.6)} ${at(-ankle, top * 0.5)} ${at(-ankle, -2)}` +
    ` Q${at(0, 1)} ${at(ankle, -2)} C${at(ankle, top * 0.5)} ${at(width, top * 0.6)} ${at(width, top)}`
  );
}

/** Light front of the neck, ending in locks of fur. It is clipped to the body. */
function bibPath(shape: Shape) {
  const { headX, headY, top } = anchorsOf(shape);
  const edge = headX + shape.neckWidth * 0.45;
  const end = top + shape.height * 0.55;
  const at = (dx: number, dy: number) => `${round(edge + dx)},${round(end + dy)}`;
  return (
    `M${round(edge - 40)},${headY} L${round(edge)},${headY}` +
    ` C${round(edge)},${round(headY + shape.neck * 0.62)} ${at(3, -16)} ${at(2, -12)}` +
    ` L${at(-3, -13)} L${at(-6, -1)} L${at(-11, -5)} L${at(-16, 7)} L${at(-40, 0)}Z`
  );
}

function tailPath(shape: Shape) {
  const { back, top } = anchorsOf(shape);
  const { tail } = shape;
  const at = (dx: number, dy: number) => `${round(back + dx)},${round(top + dy)}`;
  return (
    `M${at(-4, 6)} C${at(6, -10)} ${at(16 + tail, -14 - tail)} ${at(22 + tail, -8 - tail)}` +
    ` C${at(20 + tail * 0.67, 6)} ${at(10, 16)} ${at(-2, 18)}Z`
  );
}

/** Leaf-shaped ear held out to the side, and its light inside. */
function earPaths(shape: Shape, side: 1 | -1) {
  const { headX, headY } = anchorsOf(shape);
  const at = (dx: number, dy: number) =>
    `${round(headX + (shape.headRx * 0.78 + dx * shape.ear) * side)},${round(headY - shape.headRy * 0.35 + dy * shape.ear)}`;
  return {
    ear: `M${at(-5, -7)} C${at(8, -20)} ${at(24, -20)} ${at(34, -14)} C${at(28, 0)} ${at(12, 8)} ${at(-4, 6)}Z`,
    inside: `M${at(3, -4)} C${at(12, -13)} ${at(20, -14)} ${at(27, -11)} C${at(21, -2)} ${at(12, 2)} ${at(3, 2)}Z`,
  };
}

/** The head at each stage, from the measures of the body. */
function headOf(shape: Shape): Head {
  const { headX, headY } = anchorsOf(shape);
  const { headRx, headRy } = shape;
  return {
    cx: headX,
    cy: headY,
    rx: headRx,
    ry: headRy,
    eyes: { y: round(headY + headRy * 0.1), gap: headRx * 0.5 },
  };
}

/** The fawn asleep (US-41): folded legs with their hooves, pale spots, a little tail up. */
const SLEEP: Record<HatchedStageId, SleepShape> = {
  baby: { len: 30, h: 30, thigh: 11, paw: [8.5, 5], tail: 0.75, marks: 3 },
  small: { len: 48, h: 35, thigh: 13, paw: [9, 5.3], tail: 0.85, marks: 4 },
  big: { len: 70, h: 43, thigh: 15.5, paw: [9.5, 5.6], tail: 0.95, marks: 5 },
  adult: { len: 92, h: 51, thigh: 18, paw: [10, 6], tail: 1.05, marks: 6 },
};

export const FAWN_HEADS: Record<HatchedStageId, Head> = {
  baby: headOf(SHAPES.baby),
  small: headOf(SHAPES.small),
  big: headOf(SHAPES.big),
  adult: headOf(SHAPES.adult),
};

/** The fawn, on four legs, at each stage after the egg. */
export default function FawnBody({ palette, stage, outfit, asleep = false }: BodyProps) {
  const shape = SHAPES[stage];
  const { legWidth, headRx, headRy, spotSize, antler } = shape;
  const { body, dark, light } = palette;
  const { front, top, belly, headX, headY, frontLeg, hindLeg, hoof } = anchorsOf(shape);
  const spots = SPOTS.slice(0, shape.spots)
    .map(([x, y]) =>
      ellipsePath(
        round(front + shape.length * x),
        round(top + shape.height * y),
        spotSize,
        round(spotSize * 0.8),
      ),
    )
    .join(" ");
  // Short antlers would disappear under a hat: they go through it.
  const antlersOverHat = stage === "small" && outfit.hat !== null;
  const antlers = antler && (
    <g data-part="antlers" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {SIDES.map((side) => (
        <g
          key={side}
          transform={`translate(${round(headX + headRx * 0.32 * side)} ${round(headY - headRy * 0.82)}) scale(${side} 1)`}
        >
          <path d={antler} stroke={dark} strokeWidth={ANTLER_WIDTH + 2 * ANTLER_OUTLINE} />
          <path d={antler} stroke={light} strokeWidth={ANTLER_WIDTH} />
        </g>
      ))}
    </g>
  );
  const eyes = asleep ? (
    <ClosedEyes
      cx={headX}
      {...FAWN_HEADS[stage].eyes}
      rx={shape.eye.rx}
      lashes={(shape.eye.lash ?? 0) > 0 ? 2 : 1}
    />
  ) : (
    <SparklingEyes palette={palette} cx={headX} {...FAWN_HEADS[stage].eyes} {...shape.eye} />
  );
  const behindHead = (
    <>
      {!antlersOverHat && antlers}
      <g data-part="ears">
        {SIDES.map((side) => {
          const { ear, inside } = earPaths(shape, side);
          return (
            <g key={side}>
              <SoftShape d={ear} fill={body} palette={palette} />
              <path d={inside} fill={light} />
            </g>
          );
        })}
      </g>
    </>
  );
  const face = (
    <>
      <SoftHead palette={palette} cx={headX} cy={headY} rx={headRx} ry={headRy}>
        {FOREHEAD_SPOTS.map(([dx, k]) => (
          <ellipse
            key={dx}
            cx={headX + dx}
            cy={round(headY - headRy * k)}
            rx="2.3"
            ry="2"
            fill={light}
          />
        ))}
      </SoftHead>
      {!outfit.hat && (
        <SoftShape
          part="tuft"
          d={TUFT}
          fill={dark}
          palette={palette}
          shade={0}
          outlineWidth={1.5}
          transform={`translate(${headX} ${headY - headRy}) scale(${shape.tuft})`}
        />
      )}
      {eyes}
      <Cheeks
        cx={headX}
        x={round(headRx * 0.74)}
        y={round(headY + headRy * 0.5)}
        rx={round(headRx * 0.14)}
        opacity={0.45}
      />
      <Muzzle cx={headX} y={round(headY + headRy * 0.68)} width={5} />
      {outfit.hat}
      {antlersOverHat && antlers}
      {outfit.face}
    </>
  );
  if (asleep)
    return (
      <g data-part="creature">
        <SleepingPose
          species="fawn"
          palette={palette}
          shape={SLEEP[stage]}
          head={FAWN_HEADS[stage]}
        >
          {behindHead}
          {face}
        </SleepingPose>
      </g>
    );
  return (
    <g data-part="creature">
      <SoftShape part="tail" d={tailPath(shape)} fill={light} palette={palette} />
      <g data-part="feet">
        {[frontLeg + legWidth * 2.1, hindLeg - legWidth * 2.4].map((x) => {
          const d = farLegPath(x, belly - 4, legWidth * 0.85);
          return (
            <SoftShape key={x} d={`${d}Z`} outline={d} fill={body} palette={palette} shade={0}>
              {/* The far legs are in the shade. */}
              <path d={`${d}Z`} fill={dark} opacity="0.2" />
              <rect x={round(x - 20)} y={hoof} width="40" height="30" fill={dark} />
            </SoftShape>
          );
        })}
      </g>
      <SoftShape part="body" d={bodyPath(shape)} fill={body} palette={palette} shade={4}>
        {shape.bib && <path data-part="chest" d={bibPath(shape)} fill={light} />}
        <path data-part="spots" d={spots} fill={light} />
        <rect x="-200" y={hoof} width="400" height="40" fill={dark} />
      </SoftShape>
      {outfit.neck}
      {behindHead}
      {face}
    </g>
  );
}
