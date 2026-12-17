"use client";

import { useImperativeHandle, useRef, useState, type AnimationEvent, type Ref } from "react";
import {
  ACCESSORIES,
  type FoodId,
  PALETTES,
  SPECIES,
  STAGES,
  type AccessoryId,
  type PaletteId,
  type SpeciesId,
  type StageId,
} from "@/config/game";
import styles from "./creature.module.css";
import { INK, round, SHADOW_HALF_WIDTH } from "./drawing";
import Food, { CRUMB } from "./parts/Food";
import { SPECIES_DRAWINGS } from "./species";
import { outfitOf } from "./species/outfit";

const SHADOW = "#888780";
const HEART = "#d85a30";
const HEART_PATH = "M0 3 C0 -2 -7 -2 -7 3 C-7 7 0 10 0 13 C0 10 7 7 7 3 C7 -2 0 -2 0 3Z";
const HEARTS_PER_TAP = 3;

type Reaction = { id: number; kind: "jump" | "wobble" | "dance" | "joy" | "eat" | "wake" };
type Heart = { id: number; x: number; y: number; delay: number };
type Meal = { id: number; food: FoodId };

/** How far below the middle of the head the mouth is, in head heights: the same for every species. */
const MOUTH_DROP = 0.65;
/** Width of the food at the mouth, in head widths: the drawings of the foods are 60 units wide. */
const FOOD_WIDTH = 0.85;
const FOOD_DRAWING_WIDTH = 60;
/** When the hearts fly, once the three bites are eaten (see .eat in creature.module.css). */
const MEAL_HEARTS_DELAY_MS = 1700;
/** Each crumb falls from the chin with a bite. */
const CRUMBS = [
  { x: -5, delay: 0.55 },
  { x: 6, delay: 1 },
  { x: -1, delay: 1.45 },
];
/** Where the « z » rise from, in the frame, while the creature sleeps: above its head. */
const ZZZ = [
  { x: 0, y: 0, size: 13, delay: 0 },
  { x: 11, y: -13, size: 17, delay: 0.8 },
  { x: 25, y: -29, size: 23, delay: 1.6 },
];
const ZZZ_AT = { x: 146, y: 162 };
/** The « Miam ! » bubble, in the frame: its size, and the margin it keeps from the edge. */
const BUBBLE = { width: 70, height: 30, margin: 6 };

/**
 * Lets a screen make the creature react, for example when a point is given, dance when a mission
 * is done (an egg wobbles with joy), or eat a food (US-39; an egg does not eat).
 */
export type CreatureHandle = { react: () => void; dance: () => void; eat: (food: FoodId) => void };

type CreatureProps = {
  stage: StageId;
  color: PaletteId;
  /** Chosen with the egg. Until it hatches, only the kind of egg is told. */
  species: SpeciesId;
  /** Accessories to wear (only those unlocked: see src/domain/wardrobe). An egg wears nothing. */
  accessories?: readonly AccessoryId[];
  /** The egg shows a crack: hatching is near (see isAboutToHatch in src/domain/progress). */
  cracked?: boolean;
  /** Called when the child touches the creature (an interactive one), for example to play a sound. */
  onTouch?: () => void;
  /** When true, the creature is a button that jumps (or wobbles, as an egg) when touched. */
  interactive?: boolean;
  /**
   * The child's first name while their creature sleeps (US-41): it lies on its belly, eyes closed,
   * breathing slowly. A touch makes it smile in its sleep, with a heart. An egg never sleeps.
   */
  asleep?: string | null;
  className?: string;
  ref?: Ref<CreatureHandle>;
};

/** The child's creature, drawn in SVG for a species, at a given stage and in a given color. Breathes and blinks at rest. */
export default function Creature({
  stage,
  color,
  species,
  accessories = [],
  cracked = false,
  interactive = false,
  asleep = null,
  onTouch,
  className,
  ref,
}: CreatureProps) {
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [hearts, setHearts] = useState<Heart[]>([]);
  const [meal, setMeal] = useState<Meal | null>(null);
  const nextId = useRef(0);

  const palette = PALETTES.find((candidate) => candidate.id === color);
  const stageIndex = STAGES.findIndex((candidate) => candidate.id === stage);
  if (!palette) throw new Error(`Unknown creature color: ${color}`);
  if (stageIndex === -1) throw new Error(`Unknown creature stage: ${stage}`);
  const stageLabel = STAGES[stageIndex].label;
  const speciesConfig = SPECIES.find((candidate) => candidate.id === species);
  if (!speciesConfig) throw new Error(`Unknown creature species: ${species}`);
  const { Egg, Body, heads, scale: scales } = SPECIES_DRAWINGS[species];
  const scale = scales[stage];

  const isEgg = stage === "egg";
  const sleeping = !isEgg && asleep !== null;
  const showsCrack = isEgg && cracked;
  // Before hatching, only the kind of egg is told: the species is a surprise.
  const speciesLabel = (isEgg ? speciesConfig.eggLabel : speciesConfig.label).toLowerCase();
  const wornLabels = isEgg
    ? []
    : ACCESSORIES.filter((accessory) => accessories.includes(accessory.id)).map((accessory) =>
        accessory.label.toLowerCase(),
      );
  const wornLabel = wornLabels.length > 0 ? `, avec ${wornLabels.join(", ")}` : "";

  const drawing =
    stage === "egg" ? (
      <Egg palette={palette} cracked={cracked} />
    ) : (
      <Body
        palette={palette}
        stage={stage}
        outfit={outfitOf(accessories, heads[stage])}
        asleep={sleeping}
      />
    );

  /** Hearts flying from the creature, `after` ms from now. */
  function addHearts(id: number, after = 0, count = HEARTS_PER_TAP) {
    const added = Array.from({ length: count }, (_, index) => ({
      id: id + index,
      x: 110 + Math.random() * 60,
      y: 110 + Math.random() * 30,
      delay: after + index * 120,
    }));
    setHearts((current) => [...current, ...added]);
  }

  function react(big = false) {
    const id = nextId.current;
    nextId.current += HEARTS_PER_TAP;
    // With reduced motion there is no jump or wobble, so no animationend would clear it.
    // Asleep, it does not wake: it smiles in its sleep, and a heart flies.
    if (sleeping) return addHearts(id, 0, 1);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const kind = big ? (isEgg ? "joy" : "dance") : isEgg ? "wobble" : "jump";
    // A new key remounts the reaction group, so a tap during an animation restarts it.
    if (!reducedMotion) setReaction({ id, kind });
    if (isEgg) return;
    addHearts(id);
  }

  /** The food comes to the mouth, is eaten in three bites, then hearts fly and it says « Miam ! ». */
  function eat(food: FoodId) {
    if (isEgg) return;
    const id = nextId.current;
    nextId.current += HEARTS_PER_TAP;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion) setReaction({ id, kind: "eat" });
    // A new id remounts the meal, so a meal during another starts again.
    setMeal({ id, food });
    addHearts(id, MEAL_HEARTS_DELAY_MS);
  }

  // Woken up, it stretches, yawns and gets up. Adjusting state while rendering, as React
  // recommends for values derived from props.
  const [wasAsleep, setWasAsleep] = useState(sleeping);
  // Wake-ups get negative ids, never those of the hearts.
  const [wakes, setWakes] = useState(0);
  if (wasAsleep !== sleeping) {
    setWasAsleep(sleeping);
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!sleeping && !reducedMotion) {
      setWakes(wakes + 1);
      setReaction({ id: -(wakes + 1), kind: "wake" });
    }
  }

  useImperativeHandle(ref, () => ({
    react: () => react(),
    dance: () => react(true),
    eat,
  }));

  function endReaction(event: AnimationEvent<SVGGElement>) {
    if (event.target === event.currentTarget) setReaction(null);
  }

  function removeHeart(id: number) {
    setHearts((current) => current.filter((heart) => heart.id !== id));
  }

  const head = stage === "egg" ? null : heads[stage];
  const mouth = head && { x: head.cx, y: head.cy + head.ry * MOUTH_DROP };
  // The bubble stands by the head, inside the frame.
  const bubble = head && {
    x: Math.min(140 + (head.cx + head.rx) * scale, 280 - BUBBLE.width - BUBBLE.margin),
    y: Math.max(226 + (head.cy - head.ry) * scale - BUBBLE.height, BUBBLE.margin),
  };

  const svg = (
    <svg
      viewBox="0 0 280 260"
      role="img"
      aria-label={`${sleeping ? `${asleep} dort. ` : ""}Créature ${palette.label.toLowerCase()}, stade ${stageLabel.toLowerCase()}, ${speciesLabel}${showsCrack ? ", œuf qui va bientôt éclore" : ""}${wornLabel}`}
      data-stage={stage}
      data-color={color}
      data-species={species}
      data-asleep={sleeping || undefined}
      // The species stand tall: a jump may go a little over the top of the frame.
      overflow="visible"
      className={interactive ? styles.svg : className}
    >
      {/* Lying down, the creature draws its own long shadow. */}
      {!sleeping && (
        <ellipse
          data-part="shadow"
          cx="140"
          cy="228"
          rx={Math.round(SHADOW_HALF_WIDTH * scale)}
          ry="6"
          fill={SHADOW}
          opacity="0.2"
        />
      )}
      <g transform={`translate(140 226) scale(${scale})`}>
        <g
          key={reaction?.id ?? "rest"}
          data-reaction={reaction?.kind}
          className={reaction ? styles[reaction.kind] : undefined}
          onAnimationEnd={endReaction}
        >
          <g data-part="breathing" className={sleeping ? styles.sleep : styles.breathe}>
            {drawing}
          </g>
          {/* Woken up, it yawns as it stretches. */}
          {reaction?.kind === "wake" && mouth && (
            <ellipse
              data-part="yawn"
              cx={mouth.x}
              cy={mouth.y}
              rx="7"
              ry="7"
              fill={INK}
              className={styles.yawn}
            />
          )}
        </g>
        {meal && head && mouth && (
          <g key={meal.id} data-part="meal" transform={`translate(${mouth.x} ${mouth.y})`}>
            <ellipse data-part="open-mouth" rx="6" ry="5" fill={INK} className={styles.chew} />
            <g transform={`scale(${round((head.rx * FOOD_WIDTH) / FOOD_DRAWING_WIDTH)})`}>
              <g className={styles.food}>
                <Food food={meal.food} />
              </g>
            </g>
            {CRUMBS.map(({ x, delay }) => (
              <circle
                key={x}
                data-part="crumb"
                cx={x}
                cy="10"
                r="2.6"
                fill={CRUMB[meal.food]}
                className={styles.crumb}
                style={{ animationDelay: `${delay}s` }}
              />
            ))}
          </g>
        )}
      </g>
      {sleeping && (
        <g
          data-part="zzz"
          transform={`translate(${ZZZ_AT.x} ${ZZZ_AT.y})`}
          fill="#eef0ff"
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
      )}
      {meal && bubble && (
        <g
          key={meal.id}
          data-part="bubble"
          transform={`translate(${Math.round(bubble.x)} ${Math.round(bubble.y)})`}
        >
          <g className={styles.bubble} onAnimationEnd={() => setMeal(null)}>
            <rect
              width={BUBBLE.width}
              height={BUBBLE.height}
              rx={BUBBLE.height / 2}
              fill="#fff"
              stroke={INK}
              strokeWidth="2"
            />
            <text
              x={BUBBLE.width / 2}
              y={BUBBLE.height / 2 + 5}
              textAnchor="middle"
              fontSize="15"
              fontWeight="800"
              fill={INK}
            >
              Miam !
            </text>
          </g>
        </g>
      )}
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
