"use client";

import { useImperativeHandle, useRef, useState, type AnimationEvent, type Ref } from "react";
import {
  ACCESSORIES,
  PALETTES,
  SPECIES,
  STAGES,
  type AccessoryId,
  type PaletteId,
  type SpeciesId,
  type StageId,
} from "@/config/game";
import AdultBody from "./bodies/AdultBody";
import BabyBody from "./bodies/BabyBody";
import BigBody from "./bodies/BigBody";
import SmallBody from "./bodies/SmallBody";
import styles from "./creature.module.css";
import CreatureAccessories from "./CreatureAccessories";
import { SHADOW_HALF_WIDTH, STAGE_SCALE } from "./drawing";
import Egg from "./Egg";
import { SPECIES_DRAWINGS } from "./species";
import { outfitOf } from "./species/outfit";

/** Each stage after the egg has its own body: the creature matures, it does not only grow. */
const BODIES = { baby: BabyBody, small: SmallBody, big: BigBody, adult: AdultBody } as const;

const SHADOW = "#888780";
const HEART = "#d85a30";
const HEART_PATH = "M0 3 C0 -2 -7 -2 -7 3 C-7 7 0 10 0 13 C0 10 7 7 7 3 C7 -2 0 -2 0 3Z";
const HEARTS_PER_TAP = 3;

type Reaction = { id: number; kind: "jump" | "wobble" };
type Heart = { id: number; x: number; y: number; delay: number };

/** Lets a screen make the creature react, for example when a point is given. */
export type CreatureHandle = { react: () => void };

type CreatureProps = {
  stage: StageId;
  color: PaletteId;
  /**
   * Species to draw. Without one, the creature keeps its V2 drawings: the app moves to the species
   * with US-21.
   */
  species?: SpeciesId;
  /** Accessories to wear (only those unlocked: see src/domain/wardrobe). An egg wears nothing. */
  accessories?: readonly AccessoryId[];
  /** The egg shows a crack: hatching is near (see isAboutToHatch in src/domain/progress). */
  cracked?: boolean;
  /** Called when the child touches the creature (an interactive one), for example to play a sound. */
  onTouch?: () => void;
  /** When true, the creature is a button that jumps (or wobbles, as an egg) when touched. */
  interactive?: boolean;
  className?: string;
  ref?: Ref<CreatureHandle>;
};

/** The child's creature, drawn in SVG at a given stage and in a given color. Breathes and blinks at rest. */
export default function Creature({
  stage,
  color,
  species,
  accessories = [],
  cracked = false,
  interactive = false,
  onTouch,
  className,
  ref,
}: CreatureProps) {
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [hearts, setHearts] = useState<Heart[]>([]);
  const nextId = useRef(0);

  const palette = PALETTES.find((candidate) => candidate.id === color);
  const stageIndex = STAGES.findIndex((candidate) => candidate.id === stage);
  if (!palette) throw new Error(`Unknown creature color: ${color}`);
  if (stageIndex === -1) throw new Error(`Unknown creature stage: ${stage}`);
  const stageLabel = STAGES[stageIndex].label;
  const speciesConfig = SPECIES.find((candidate) => candidate.id === species);
  if (species && !speciesConfig) throw new Error(`Unknown creature species: ${species}`);
  const speciesDrawing = species && SPECIES_DRAWINGS[species];
  const scale = speciesDrawing ? speciesDrawing.scale[stage] : STAGE_SCALE[stage];

  const isEgg = stage === "egg";
  const showsCrack = isEgg && cracked;
  // Before hatching, only the kind of egg is told: the species is a surprise.
  const speciesLabel = speciesConfig
    ? `, ${(isEgg ? speciesConfig.eggLabel : speciesConfig.label).toLowerCase()}`
    : "";
  const wornLabels = isEgg
    ? []
    : ACCESSORIES.filter((accessory) => accessories.includes(accessory.id)).map((accessory) =>
        accessory.label.toLowerCase(),
      );
  const wornLabel = wornLabels.length > 0 ? `, avec ${wornLabels.join(", ")}` : "";

  let drawing;
  if (speciesDrawing) {
    const { Egg: SpeciesEgg, Body } = speciesDrawing;
    drawing =
      stage === "egg" ? (
        <SpeciesEgg palette={palette} cracked={cracked} />
      ) : (
        <Body
          palette={palette}
          stage={stage}
          outfit={outfitOf(accessories, speciesDrawing.heads[stage])}
        />
      );
  } else if (stage === "egg") {
    drawing = <Egg palette={palette} cracked={cracked} />;
  } else {
    const Body = BODIES[stage];
    drawing = (
      <>
        <Body palette={palette} />
        <CreatureAccessories accessories={accessories} stage={stage} />
      </>
    );
  }

  function react() {
    const id = nextId.current;
    nextId.current += HEARTS_PER_TAP;
    // With reduced motion there is no jump or wobble, so no animationend would clear it.
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A new key remounts the reaction group, so a tap during an animation restarts it.
    if (!reducedMotion) setReaction({ id, kind: isEgg ? "wobble" : "jump" });
    if (isEgg) return;
    const added = Array.from({ length: HEARTS_PER_TAP }, (_, index) => ({
      id: id + index,
      x: 110 + Math.random() * 60,
      y: 110 + Math.random() * 30,
      delay: index * 120,
    }));
    setHearts((current) => [...current, ...added]);
  }

  useImperativeHandle(ref, () => ({ react }));

  function endReaction(event: AnimationEvent<SVGGElement>) {
    if (event.target === event.currentTarget) setReaction(null);
  }

  function removeHeart(id: number) {
    setHearts((current) => current.filter((heart) => heart.id !== id));
  }

  const svg = (
    <svg
      viewBox="0 0 280 260"
      role="img"
      aria-label={`Créature ${palette.label.toLowerCase()}, stade ${stageLabel.toLowerCase()}${speciesLabel}${showsCrack ? ", œuf qui va bientôt éclore" : ""}${wornLabel}`}
      data-stage={stage}
      data-color={color}
      data-species={species}
      // The species stand tall: a jump may go a little over the top of the frame.
      overflow={species ? "visible" : undefined}
      className={interactive ? styles.svg : className}
    >
      <ellipse
        data-part="shadow"
        cx="140"
        cy="228"
        rx={Math.round(SHADOW_HALF_WIDTH * scale)}
        ry="6"
        fill={SHADOW}
        opacity="0.2"
      />
      <g transform={`translate(140 226) scale(${scale})`}>
        <g
          key={reaction?.id ?? "rest"}
          data-reaction={reaction?.kind}
          className={reaction ? styles[reaction.kind] : undefined}
          onAnimationEnd={endReaction}
        >
          <g data-part="breathing" className={styles.breathe}>
            {drawing}
          </g>
        </g>
      </g>
      {hearts.map((heart) => (
        <g key={heart.id} transform={`translate(${heart.x} ${heart.y})`}>
          <path
            data-part="heart"
            d={HEART_PATH}
            fill={HEART}
            className={styles.heart}
            style={{ animationDelay: `${heart.delay}ms` }}
            onAnimationEnd={() => removeHeart(heart.id)}
          />
        </g>
      ))}
    </svg>
  );

  if (!interactive) return svg;
  return (
    <button
      type="button"
      onClick={() => {
        react();
        onTouch?.();
      }}
      className={className ? `${styles.button} ${className}` : styles.button}
    >
      {svg}
    </button>
  );
}
