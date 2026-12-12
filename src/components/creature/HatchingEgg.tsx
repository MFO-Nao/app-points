import { useId, type ReactNode } from "react";
import { PALETTES, SPECIES, type Palette, type PaletteId, type SpeciesId } from "@/config/game";
import BabyBody from "./bodies/BabyBody";
import { SHADOW_HALF_WIDTH, STAGE_SCALE } from "./drawing";
import Egg, { BAND_TOP, EGG_PATH } from "./Egg";
import styles from "./hatching.module.css";
import { SPECIES_DRAWINGS } from "./species";
import { outfitOf } from "./species/outfit";

const SHADOW = "#888780";

type Hatching = {
  egg: ReactNode;
  baby: ReactNode;
  /** Same sizes as Creature: egg and baby stages. */
  eggScale: number;
  babyScale: number;
  /** Outline of the shell, and the zigzag it breaks along, wider than the egg. */
  outline: string;
  split: string;
};

/** Zigzag across an egg at a given height. */
function zigzag(y: number) {
  const points = Array.from({ length: 9 }, (_, index) => {
    const x = -60 + index * 15;
    return `${x},${index % 2 === 0 ? y + 6 : y - 6}`;
  });
  return `M${points.join(" L")}`;
}

/** The V2 egg and baby, until every child has a species (US-21). */
function v2Hatching(palette: Palette): Hatching {
  return {
    egg: <Egg palette={palette} />,
    baby: <BabyBody palette={palette} />,
    eggScale: STAGE_SCALE.egg,
    babyScale: STAGE_SCALE.baby,
    outline: EGG_PATH,
    split: BAND_TOP,
  };
}

function speciesHatching(species: SpeciesId, palette: Palette): Hatching {
  const { Egg: SpeciesEgg, Body, heads, scale, shell } = SPECIES_DRAWINGS[species];
  return {
    egg: <SpeciesEgg palette={palette} />,
    baby: <Body palette={palette} stage="baby" outfit={outfitOf([], heads.baby)} />,
    eggScale: scale.egg,
    babyScale: scale.baby,
    outline: shell.outline,
    split: zigzag(shell.splitAt),
  };
}

type HatchingEggProps = {
  color: PaletteId;
  /** Species that hatches. Without one, the V2 egg and baby (see Creature). */
  species?: SpeciesId;
  className?: string;
};

/** The egg shakes, cracks and splits open, then the baby creature pops out. Plays once. */
export default function HatchingEgg({ color, species, className }: HatchingEggProps) {
  const id = useId();
  const palette = PALETTES.find((candidate) => candidate.id === color);
  if (!palette) throw new Error(`Unknown creature color: ${color}`);
  const speciesConfig = SPECIES.find((candidate) => candidate.id === species);
  if (species && !speciesConfig) throw new Error(`Unknown creature species: ${species}`);
  const { egg, baby, eggScale, babyScale, outline, split } = species
    ? speciesHatching(species, palette)
    : v2Hatching(palette);
  const topId = `${id}-top`;
  const bottomId = `${id}-bottom`;
  const shellId = `${id}-shell`;
  // The egg is still closed when this starts: its name must not give the species away.
  const eggLabel = speciesConfig ? `, ${speciesConfig.eggLabel.toLowerCase()}` : "";

  return (
    <svg
      viewBox="0 0 280 260"
      role="img"
      aria-label={`Éclosion de la créature ${palette.label.toLowerCase()}${eggLabel}`}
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
          <path d={outline} />
        </clipPath>
      </defs>
      <ellipse
        cx="140"
        cy="228"
        rx={Math.round(SHADOW_HALF_WIDTH * babyScale)}
        ry="6"
        fill={SHADOW}
        opacity="0.2"
      />
      <g transform={`translate(140 226) scale(${babyScale})`}>
        <g data-part="hatched-baby" className={styles.baby}>
          {baby}
        </g>
      </g>
      <g transform={`translate(140 226) scale(${eggScale})`}>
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
