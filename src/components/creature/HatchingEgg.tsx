import { useId } from "react";
import { PALETTES, type PaletteId } from "@/config/game";
import CreatureBody from "./CreatureBody";
import Egg from "./Egg";
import styles from "./hatching.module.css";

/** Same sizes as Creature: egg and baby stages. */
const EGG_SCALE = 0.85;
const BABY_SCALE = 0.62;
const SHADOW = "#888780";

/** Zigzag where the shell breaks, across the egg drawn by Egg (base at the origin). */
const CRACK = "M-44,-62 L-32,-70 L-20,-58 L-8,-70 L4,-58 L16,-70 L28,-58 L44,-64";
const TOP_HALF = `${CRACK} L50,-64 L50,-130 L-50,-130 L-50,-62 Z`;
const BOTTOM_HALF = `${CRACK} L50,-64 L50,10 L-50,10 L-50,-62 Z`;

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
        rx={Math.round(48 * BABY_SCALE)}
        ry="6"
        fill={SHADOW}
        opacity="0.2"
      />
      <g transform={`translate(140 226) scale(${BABY_SCALE})`}>
        <g data-part="hatched-baby" className={styles.baby}>
          <CreatureBody
            palette={palette}
            hasEarsAndArms={false}
            hasTailAndSpots={false}
            hasWings={false}
          />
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
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}
