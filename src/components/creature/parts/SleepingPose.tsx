import { useId, type ReactNode } from "react";
import type { Palette, SpeciesId } from "@/config/game";
import { theme } from "@/config/theme";
import styles from "../creature.module.css";
import { ellipsePath, round, SHADOW } from "../drawing";
import type { Head } from "../species/types";
import SoftShape from "./SoftShape";

/**
 * The lying body of a species at a stage (US-41), sized from the standing one: how far it runs past
 * the head, the height of the back, the hind thigh, the front paws and the tail. Ground at y = 0.
 */
export type SleepShape = {
  /** Body past the head, height of the back and radius of the hind thigh. */
  len: number;
  h: number;
  thigh: number;
  /** Half width and half height of a paw (a hoof for the fawn). */
  paw: readonly [number, number];
  /** Length of the tail (its scale for the fawn), and its width where it leaves the body. */
  tail: number;
  tailBase?: number;
  /** Spines (dragon) or spots (fawn) along the back, and the size of the spines. */
  marks?: number;
  markSize?: number;
  /** Fins at the tip of the dragon's tail. */
  fins?: number;
};

/** Half width given to the head, whatever its stage: the body starts behind it. */
const HEAD_HALF = 40;
const SPINE = "M-6,3 Q-3,-4 0,-10 Q3,-4 6,3Z";
const FIN = "M-8,5 Q-4,-3 -1,-13 Q5,-5 8,5Z";
const FAWN_TAIL = "M0,-6 C10,-22 23,-29 29,-23 C26,-6 14,4 2,6Z";
/** The « z » rising above the head, from its top right: where, how big, and when. */
const ZZZ = [
  { x: 0, y: 0, size: 13, delay: 0 },
  { x: 11, y: -13, size: 17, delay: 0.8 },
  { x: 25, y: -29, size: 23, delay: 1.6 },
];

const n = round;
type Point = readonly [number, number];
type Curve = readonly [Point, Point, Point, Point];

/** A point of a cubic Bézier curve, at `u` between 0 and 1. */
function bezier(q: Curve, u: number): Point {
  const at = (k: 0 | 1) =>
    (1 - u) ** 3 * q[0][k] +
    3 * (1 - u) ** 2 * u * q[1][k] +
    3 * (1 - u) * u ** 2 * q[2][k] +
    u ** 3 * q[3][k];
  return [at(0), at(1)];
}
const curve = (q: Curve, first: boolean) =>
  (first ? `M${q[0].map(n).join(",")} ` : "") +
  `C${q
    .slice(1)
    .map((point) => point.map(n).join(","))
    .join(" ")}`;

/** Loaf-shaped back from x0 to x1, flat on the ground, rounded at the rump. */
function backOf(x0: number, x1: number, h: number) {
  const top = (u: number) => -h * Math.pow(1 - Math.pow(Math.abs(2 * u - 1), 2.4), 1 / 2.4);
  const points: Point[] = [
    [x0, -h * 0.98],
    [x0 + (x1 - x0) * 0.25, -h],
  ];
  for (let i = 0; i <= 40; i++) {
    const u = 0.5 + (i / 40) * 0.5;
    points.push([x0 + (x1 - x0) * u, top(u)]);
  }
  return {
    d: `M${n(x0 + 4)},0 L${n(x0)},-4 L${points.map(([x, y]) => `${n(x)},${n(y)}`).join(" L")} L${n(x1 - 2)},0Z`,
    top: (x: number) => top(Math.max(0.5, (x - x0) / (x1 - x0))),
  };
}

/** Two little toe lines on a paw. */
function Toes({
  x,
  y,
  pw,
  ph,
  palette,
}: {
  x: number;
  y: number;
  pw: number;
  ph: number;
  palette: Palette;
}) {
  return (
    <path
      d={`M${n(x - pw * 0.3)},${n(y - ph * 0.1)} v${n(ph * 0.6)} M${n(x + pw * 0.3)},${n(y - ph * 0.1)} v${n(ph * 0.6)}`}
      fill="none"
      stroke={palette.dark}
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.35"
    />
  );
}

/** A folded leg ending in its dark hoof, pointing forward (1) or backward (-1). */
function Hoof({
  x,
  y,
  rx,
  ry,
  flip,
  palette,
}: {
  x: number;
  y: number;
  rx: number;
  ry: number;
  flip: 1 | -1;
  palette: Palette;
}) {
  return (
    <SoftShape d={ellipsePath(n(x), n(y), n(rx), n(ry))} fill={palette.body} palette={palette}>
      <rect
        x={n(flip > 0 ? x + rx * 0.35 : x - rx * 2)}
        y={n(y - ry * 2)}
        width={n(rx * 1.7)}
        height={n(ry * 4)}
        fill={palette.dark}
      />
    </SoftShape>
  );
}

/** Dragon: crescent tail running along the ground to a sharp tip, fins on top for the older ones. */
function DragonTail({ shape, x1, palette }: { shape: SleepShape; x1: number; palette: Palette }) {
  const L = shape.tail;
  const H = L * 0.5;
  const t = shape.tailBase ?? 0;
  const bx = x1 - 14;
  const lower: Curve = [
    [bx, -1],
    [bx + L * 0.55, 3],
    [bx + L * 0.97, -H * 0.2],
    [bx + L, -H],
  ];
  const upper: Curve = [
    [bx + L, -H],
    [bx + L * 0.84, -H * 0.42],
    [bx + L * 0.5, -t * 0.95],
    [bx, -t],
  ];
  const big = (shape.fins ?? 0) > 2;
  return (
    <g data-part="tail">
      {[0.62, 0.42, 0.24].slice(0, shape.fins ?? 0).map((u, i) => {
        const [x, y] = bezier(upper, u);
        const [x2, y2] = bezier(upper, u + 0.01);
        const length = Math.hypot(x2 - x, y2 - y);
        const nx = -(y2 - y) / length;
        const ny = (x2 - x) / length;
        const angle = (Math.atan2(nx, -ny) * 180) / Math.PI;
        return (
          <SoftShape
            key={u}
            d={FIN}
            fill={palette.dark}
            palette={palette}
            shade={0}
            outlineWidth={1.5}
            transform={`translate(${n(x - nx * 2)} ${n(y - ny * 2)}) rotate(${n(angle)}) scale(${n((big ? 0.95 : 0.8) * (1 - i * 0.14))})`}
          />
        );
      })}
      <SoftShape
        d={`${curve(lower, true)} ${curve(upper, false)}Z`}
        fill={palette.body}
        palette={palette}
      />
    </g>
  );
}

/** Feline: a thick tail of even width lying along the ground, its round tip curling up. */
function FelineTail({ shape, x1, palette }: { shape: SleepShape; x1: number; palette: Palette }) {
  const maskId = useId();
  const L = shape.tail;
  const w = shape.tailBase ?? 0;
  const bx = x1 - 12;
  const y = -w / 2 - 0.5;
  const d =
    `M${n(bx)},${n(y)} C${n(bx + L * 0.4)},${n(y)} ${n(bx + L * 0.72)},${n(y)} ${n(bx + L * 0.86)},${n(y - L * 0.06)}` +
    ` C${n(bx + L * 1.02)},${n(y - L * 0.14)} ${n(bx + L)},${n(y - L * 0.42)} ${n(bx + L * 0.84)},${n(y - L * 0.46)}`;
  const stroke = { d, fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <g data-part="tail">
      <mask id={maskId}>
        <path {...stroke} stroke="#fff" strokeWidth={n(w)} />
      </mask>
      <path {...stroke} stroke={palette.dark} strokeWidth={n(w + 5.2)} />
      <path {...stroke} stroke={palette.body} strokeWidth={n(w)} />
      {/* A soft shadow along the underside, like the crescent shadow of the other shapes. */}
      <g mask={`url(#${maskId})`}>
        <path
          {...stroke}
          stroke={palette.dark}
          strokeWidth={n(w * 0.38)}
          opacity="0.2"
          transform={`translate(${n(w * 0.12)} ${n(w * 0.3)})`}
        />
      </g>
    </g>
  );
}

type Props = {
  species: SpeciesId;
  palette: Palette;
  shape: SleepShape;
  /** The standing head, to rest its chin on the front paws. */
  head: Head;
  /** The head's drawing, eyes closed, as it stands: it is moved onto the paws. */
  children: ReactNode;
};

/**
 * A creature asleep (US-41): on its belly, chin on its front paws, eyes closed, its body stretched
 * out on the side down to the tail. Drawn as in docs/reference/sommeil.html, centred on x = 0.
 */
export default function SleepingPose({ species, palette, shape, head, children }: Props) {
  const { len, h, thigh, paw } = shape;
  const [pw, ph] = paw;
  const tailReach = species === "fawn" ? 18 : shape.tail * 0.95;
  const width = HEAD_HALF * 2 + len + tailReach;
  const hx = -width / 2 + HEAD_HALF;
  const x0 = hx - 6;
  const x1 = hx + HEAD_HALF + len;
  const back = backOf(x0, x1, h);
  const marks = shape.marks ?? 0;
  const along = (i: number, from: number, span: number) =>
    hx + HEAD_HALF * from + len * span * (marks === 1 ? 0.5 : i / (marks - 1)) + 4;
  const right = x1 + tailReach * 0.8;
  const chin = head.cy + head.ry;
  const lift = ph * 0.9;
  const tx = x1 - thigh * 1.05;
  const ty = -thigh * 0.9;
  // Soft scale lines across the dragon's flank.
  let stripes = "";
  if (species === "dragon")
    for (let x = hx + HEAD_HALF + 6; x < x1 - thigh * 1.6; x += 15)
      stripes += `M${n(x)},${n(-h * 0.2)} Q${n(x + 2.5)},${n(-h * 0.1)} ${n(x)},1 `;

  return (
    <g data-part="asleep">
      <ellipse
        data-part="shadow"
        cx={n((hx - HEAD_HALF + right) / 2)}
        cy="2"
        rx={n((right - hx + HEAD_HALF) / 2 + 6)}
        ry="6.5"
        fill={SHADOW}
        opacity="0.2"
      />
      {species === "dragon" && (
        <g data-part="spines">
          {Array.from({ length: marks }, (_, i) => {
            const x = along(i, 0.75, 0.82);
            const slope = (back.top(x + 1) - back.top(x - 1)) / 2;
            return (
              <SoftShape
                key={i}
                d={SPINE}
                fill={palette.dark}
                palette={palette}
                shade={0}
                outlineWidth={1.6}
                transform={`translate(${n(x)} ${n(back.top(x) + 2)}) rotate(${n((Math.atan(slope) * 180) / Math.PI)}) scale(${shape.markSize ?? 1})`}
              />
            );
          })}
        </g>
      )}
      {species === "dragon" && <DragonTail shape={shape} x1={x1} palette={palette} />}
      {species === "feline" && <FelineTail shape={shape} x1={x1} palette={palette} />}
      {species === "fawn" && (
        <SoftShape
          part="tail"
          d={FAWN_TAIL}
          fill={palette.light}
          palette={palette}
          transform={`translate(${n(x1 - 10)} ${n(-h * 0.72)}) rotate(-8) scale(${shape.tail})`}
        />
      )}
      <SoftShape part="body" d={back.d} fill={palette.body} palette={palette}>
        <path
          data-part="belly"
          d={`M${n(x0 - 4)},${n(-h * 0.12)} C${n(x0 + len * 0.5)},${n(-h * 0.2)} ${n(x1 - thigh)},${n(-h * 0.2)} ${n(x1 + 6)},${n(-h * 0.04)} L${n(x1 + 6)},6 L${n(x0 - 4)},6Z`}
          fill={palette.light}
        />
        {species === "fawn" &&
          Array.from({ length: marks }, (_, i) => {
            const x = along(i, 0.9, 0.62);
            return (
              <ellipse
                key={i}
                data-part="spot"
                cx={n(x)}
                cy={n(back.top(x) + h * (i % 2 ? 0.42 : 0.26))}
                rx={n(2.4 + h * 0.04)}
                ry={n(1.8 + h * 0.03)}
                fill="#fff"
                opacity="0.85"
              />
            );
          })}
        {stripes && (
          <path
            d={stripes}
            fill="none"
            stroke={palette.dark}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.14"
          />
        )}
      </SoftShape>
      <g data-part="hind-leg">
        <SoftShape
          d={ellipsePath(n(tx), n(ty), thigh, n(thigh * 0.86))}
          fill={palette.body}
          palette={palette}
        />
        {species === "fawn" ? (
          <Hoof
            x={tx + thigh * 0.45}
            y={-ph * 0.75}
            rx={pw * 1.05}
            ry={ph * 0.85}
            flip={1}
            palette={palette}
          />
        ) : (
          <>
            <SoftShape
              d={ellipsePath(n(tx + thigh * 0.55), n(-ph * 0.75), n(pw * 1.05), n(ph * 0.9))}
              fill={palette.body}
              palette={palette}
            />
            <Toes x={tx + thigh * 0.55} y={-ph * 0.75} pw={pw} ph={ph} palette={palette} />
          </>
        )}
      </g>
      <g data-part="resting-head" transform={`translate(${n(hx - head.cx)} ${n(-chin - lift)})`}>
        {children}
      </g>
      {/* Little « z » rise and fade above the top right of the head. */}
      <g
        data-part="zzz"
        transform={`translate(${n(hx + head.rx * 0.7)} ${n(-lift - head.ry * 2 - 8)})`}
        fill={theme.night.foreground}
        fontWeight="800"
      >
        {ZZZ.map(({ x, y, size, delay }) => (
          <text
            key={size}
            x={x}
            y={y}
            fontSize={size}
            className={styles.z}
            style={{ animationDelay: `${delay}s` }}
          >
            z
          </text>
        ))}
      </g>
      <g data-part="paws">
        {([-1, 1] as const).map((side) => {
          const x = hx + side * 21;
          return species === "fawn" ? (
            <Hoof key={side} x={x} y={-ph} rx={pw} ry={ph} flip={-1} palette={palette} />
          ) : (
            <g key={side}>
              <SoftShape d={ellipsePath(n(x), -ph, pw, ph)} fill={palette.body} palette={palette} />
              <Toes x={x} y={-ph} pw={pw} ph={ph} palette={palette} />
            </g>
          );
        })}
      </g>
    </g>
  );
}
