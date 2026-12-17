"use client";

import type { CSSProperties } from "react";
import styles from "./poop.module.css";
import type { ShownPoop } from "./usePoops";

const BROWN = "#a06a43";
const DARK_BROWN = "#6b4226";
const SHADOW = "#888780";
const STINK = "#8b8a82";
const SPARK = "#fac775";
const SPARK_PATH = "M0,-10 C1,-3 3,-1 10,0 C3,1 1,3 0,10 C-1,3 -3,1 -10,0 C-3,-1 -1,-3 0,-10Z";
const SPARKS = [0, 60, 120, 180, 240, 300];

/** Where each poop stands, by its slot: on the ground, left then right of the creature. */
const PLACES: CSSProperties[] = [
  { left: "0%" },
  { right: "0%" },
  { left: "15%" },
  { right: "15%" },
];

/** A little poop, no face, with its stink lines. */
function PoopDrawing({ leaving, onGone }: { leaving: boolean; onGone: () => void }) {
  return (
    <svg viewBox="0 -30 60 86" aria-hidden="true">
      {!leaving && (
        <path
          className={styles.stink}
          d="M18,-2 C14,-8 22,-12 18,-18 C14,-24 20,-27 19,-30 M30,-2 C26,-8 34,-12 30,-18 C26,-24 32,-27 31,-30 M42,-2 C38,-8 46,-12 42,-18 C38,-24 44,-27 43,-30"
          fill="none"
          stroke={STINK}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      <g
        data-part="poop"
        className={leaving ? styles.spin : undefined}
        onAnimationEnd={(event) => {
          if (leaving && event.target === event.currentTarget) onGone();
        }}
      >
        <ellipse cx="30" cy="52" rx="22" ry="3.5" fill={SHADOW} opacity="0.2" />
        <path
          d="M8,50 C2,50 2,38 12,37 C8,30 16,24 22,26 C20,18 28,12 34,16 C33,8 42,6 44,14 C50,16 50,24 46,27 C54,28 56,38 50,40 C58,42 58,50 52,50Z"
          fill={BROWN}
          stroke={DARK_BROWN}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M14,44 C22,46 38,46 48,44 M18,33 C26,35 36,35 44,33 M27,22 C31,23 36,23 40,21"
          fill="none"
          stroke={DARK_BROWN}
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
        />
        <ellipse
          cx="36"
          cy="18"
          rx="3"
          ry="1.8"
          fill="#fff"
          opacity="0.45"
          transform="rotate(-25 36 18)"
        />
      </g>
      {leaving &&
        SPARKS.map((angle) => (
          <g key={angle} transform="translate(30 30)">
            <path
              data-part="spark"
              d={SPARK_PATH}
              fill={SPARK}
              className={styles.spark}
              style={{ "--angle": `${angle}deg` } as CSSProperties}
            />
          </g>
        ))}
    </svg>
  );
}

type Props = {
  poops: readonly ShownPoop[];
  onClean: (id: string, slot: number) => void;
  onGone: (id: string) => void;
};

/**
 * The poops by the creature, each a button that cleans it (US-40). A poop being cleaned spins away
 * and is no longer a button.
 */
export default function Poops({ poops, onClean, onGone }: Props) {
  return poops.map(({ id, slot, leaving }) =>
    leaving ? (
      <span key={id} aria-hidden="true" className={styles.poop} style={PLACES[slot]}>
        <PoopDrawing leaving onGone={() => onGone(id)} />
      </span>
    ) : (
      <button
        key={id}
        type="button"
        aria-label="Nettoyer le caca"
        onClick={() => onClean(id, slot)}
        className={styles.poop}
        style={PLACES[slot]}
      >
        <PoopDrawing leaving={false} onGone={() => onGone(id)} />
      </button>
    ),
  );
}
