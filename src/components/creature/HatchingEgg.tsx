import { useId } from "react";
import { PALETTES, SPECIES, type PaletteId, type SpeciesId } from "@/config/game";
import { SHADOW_HALF_WIDTH } from "./drawing";
import styles from "./hatching.module.css";
import { SPECIES_DRAWINGS } from "./species";
import { outfitOf } from "./species/outfit";

const SHADOW = "#888780";

/** Zigzag across an egg at a given height. */
function zigzag(y: number) {
  const points = Array.from({ length: 9 }, (_, index) => {
    const x = -60 + index * 15;
    return `${x},${index % 2 === 0 ? y + 6 : y - 6}`;
  });
  return `M${points.join(" L")}`;
}

type HatchingEggProps = {
  color: PaletteId;
  /** Species that hatches. */
  species: SpeciesId;
  className?: string;
};

/** The egg shakes, cracks and splits open, then the baby creature pops out. Plays once. */
export default function HatchingEgg({ color, species, className }: HatchingEggProps) {
  const id = useId();
  const palette = PALETTES.find((candidate) => candidate.id === color);
  if (!palette) throw new Error(`Unknown creature color: ${color}`);
  const speciesConfig = SPECIES.find((candidate) => candidate.id === species);
  if (!speciesConfig) throw new Error(`Unknown creature species: ${species}`);
  const { Egg, Body, heads, scale, shell } = SPECIES_DRAWINGS[species];
  const egg = <Egg palette={palette} />;
  // Where the shell breaks: wider than the egg.
  const split = zigzag(shell.splitAt);
  const topId = `${id}-top`;
  const bottomId = `${id}-bottom`;
  const shellId = `${id}-shell`;
  // The egg is still closed when this starts: its name must not give the species away.
  const eggLabel = speciesConfig.eggLabel.toLowerCase();

  return (
    <svg
      viewBox="0 0 280 260"
      role="img"
      aria-label={`Éclosion de la créature ${palette.label.toLowerCase()}, ${eggLabel}`}
      className={className}
    >
      <defs>
        <clipPath id={topId}>
          <path d={`${split} L60,-180 L-60,-180 Z`} />
        </clipPath>
        <clipPath id={bottomId}>
          <path d={`${split} L60,10 L-60,10 Z`} />
        </clipPath>
        <clipPath id={shellId}>
          <path d={shell.outline} />
        </clipPath>
      </defs>
      <ellipse
        cx="140"
        cy="228"
        rx={Math.round(SHADOW_HALF_WIDTH * scale.baby)}
        ry="6"
        fill={SHADOW}
        opacity="0.2"
      />
      <g transform={`translate(140 226) scale(${scale.baby})`}>
        <g data-part="hatched-baby" className={styles.baby}>
          <Body palette={palette} stage="baby" outfit={outfitOf([], heads.baby)} />
        </g>
      </g>
      <g transform={`translate(140 226) scale(${scale.egg})`}>
        <g data-part="shaking-egg" className={styles.shake}>
          <g data-part="egg-bottom" className={styles.bottom}>
            <g clipPath={`url(#${bottomId})`}>{egg}</g>
          </g>
          <g data-part="egg-top" className={styles.top}>
            <g clipPath={`url(#${topId})`}>{egg}</g>
          </g>
          {/* The line drawn stays inside the egg. */}
          <g clipPath={`url(#${shellId})`}>
            <path
              data-part="crack"
              d={split}
              className={styles.crack}
              fill="none"
              stroke={palette.dark}
              strokeWidth="3.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
