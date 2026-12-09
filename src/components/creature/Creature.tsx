"use client";

import { useImperativeHandle, useRef, useState, type AnimationEvent, type Ref } from "react";
import {
  ACCESSORIES,
  PALETTES,
  STAGES,
  type AccessoryId,
  type PaletteId,
  type StageId,
} from "@/config/game";
import styles from "./creature.module.css";
import CreatureAccessories from "./CreatureAccessories";
import CreatureBody from "./CreatureBody";
import Egg from "./Egg";

/** Drawing size of each stage, relative to the adult. Part of the creature's look, not a game value. */
const STAGE_SCALE: Record<StageId, number> = {
  egg: 0.85,
  baby: 0.62,
  small: 0.76,
  big: 0.9,
  adult: 1.02,
};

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
  /** Accessories to wear (only those unlocked: see src/domain/wardrobe). An egg wears nothing. */
  accessories?: readonly AccessoryId[];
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
  accessories = [],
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
  const scale = STAGE_SCALE[stage];
  const reached = (minimum: StageId) =>
    stageIndex >= STAGES.findIndex((candidate) => candidate.id === minimum);
  const isEgg = stage === "egg";
  const wornLabels = isEgg
    ? []
    : ACCESSORIES.filter((accessory) => accessories.includes(accessory.id)).map((accessory) =>
        accessory.label.toLowerCase(),
      );
  const wornLabel = wornLabels.length > 0 ? `, avec ${wornLabels.join(", ")}` : "";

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
      aria-label={`Créature ${palette.label.toLowerCase()}, stade ${stageLabel.toLowerCase()}${wornLabel}`}
      data-stage={stage}
      data-color={color}
      className={interactive ? styles.svg : className}
    >
      <ellipse
        data-part="shadow"
        cx="140"
        cy="228"
        rx={Math.round(48 * scale)}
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
            {stage === "egg" ? (
              <Egg palette={palette} />
            ) : (
              <>
                <CreatureAccessories accessories={accessories} stage={stage} layer="behind" />
                <CreatureBody
                  palette={palette}
                  hasEarsAndArms={reached("small")}
                  hasTailAndSpots={reached("big")}
                  hasWings={reached("adult")}
                />
                <CreatureAccessories accessories={accessories} stage={stage} layer="front" />
              </>
            )}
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
