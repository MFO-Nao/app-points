import { useId } from "react";
import { PALETTES, type PaletteId } from "@/config/game";
import BabyBody from "./bodies/BabyBody";
import { SHADOW_HALF_WIDTH, STAGE_SCALE } from "./drawing";
import Egg, { BAND_TOP } from "./Egg";
import styles from "./hatching.module.css";

/** Same sizes as Creature: egg and baby stages. */
const EGG_SCALE = STAGE_SCALE.egg;
const BABY_SCALE = STAGE_SCALE.baby;
const SHADOW = "#888780";

/** The shell breaks along the top of the egg's zigzag band: the line drawn stays inside the egg. */
const CRACK = "M-49,-61 L-44,-70 L-30,-58 L-15,-70 L0,-58 L15,-70 L30,-58 L44,-70 L49,-61";
const TOP_HALF = `${BAND_TOP} L60,-130 L-60,-130 Z`;
const BOTTOM_HALF = `${BAND_TOP} L60,10 L-60,10 Z`;

type HatchingEggProps = {
  color: PaletteId;
  className?: string;
};

/** The egg shakes, cracks and splits open, then the baby creature pops out. Plays once. */
export default function HatchingEgg({ color, className }: HatchingEggProps) {
  const id = useId();
  const palette = PALETTES.find((candidate) => candidate.id === color);
  if (!palette) throw new Error(`Unknown creature color: ${color}`);
  const topId = `${id}-top`;
  const bottomId = `${id}-bottom`;

  return (
    <svg
      viewBox="0 0 280 260"
      role="img"
      aria-label={`Éclosion de la créature ${palette.label.toLowerCase()}`}
      className={className}
    >
      <defs>
        <clipPath id={topId}>
          <path d={TOP_HALF} />
        </clipPath>
        <clipPath id={bottomId}>
          <path d={BOTTOM_HALF} />
        </clipPath>
      </defs>
      <ellipse
        cx="140"
        cy="228"
        rx={Math.round(SHADOW_HALF_WIDTH * BABY_SCALE)}
        ry="6"
        fill={SHADOW}
        opacity="0.2"
      />
      <g transform={`translate(140 226) scale(${BABY_SCALE})`}>
        <g data-part="hatched-baby" className={styles.baby}>
          <BabyBody palette={palette} />
        </g>
      </g>
      <g transform={`translate(140 226) scale(${EGG_SCALE})`}>
        <g data-part="shaking-egg" className={styles.shake}>
          <g data-part="egg-bottom" className={styles.bottom}>
            <g clipPath={`url(#${bottomId})`}>
              <Egg palette={palette} />
            </g>
          </g>
          <g data-part="egg-top" className={styles.top}>
            <g clipPath={`url(#${topId})`}>
              <Egg palette={palette} />
            </g>
          </g>
          <path
            data-part="crack"
            d={CRACK}
            className={styles.crack}
            fill="none"
            stroke={palette.dark}
            strokeWidth="3.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}
