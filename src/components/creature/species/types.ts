import type { ComponentType, ReactNode } from "react";
import type { Palette, StageId } from "@/config/game";

/** Stages after hatching: those with a body. */
export type HatchedStageId = Exclude<StageId, "egg">;

export type EggProps = {
  palette: Palette;
  /** Shows a crack at the top: hatching is near. */
  cracked?: boolean;
};

/** Where the head is, to place the accessories: its middle, its half width and height, its eyes. */
export type Head = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** Height of the eyes, and distance of each one from the middle. */
  eyes: { y: number; gap: number };
};

/** Accessories worn, by layer. The body draws each layer at its depth; null when there is none. */
export type Outfit = {
  /** Over the body, under the head, so that it never hides the mouth. */
  neck: ReactNode;
  /** Over the head. The tuft is tucked under it. */
  hat: ReactNode;
  /** Over everything. */
  face: ReactNode;
};

export type BodyProps = {
  palette: Palette;
  stage: HatchedStageId;
  outfit: Outfit;
  /** Lying on its belly, eyes closed (US-41). The neck accessory is hidden. */
  asleep?: boolean;
};

/** Everything needed to draw a species, from its egg to the adult. All drawings stand on the origin. */
export type SpeciesDrawing = {
  Egg: ComponentType<EggProps>;
  Body: ComponentType<BodyProps>;
  /** The head at each stage after the egg: every species can wear every accessory. */
  heads: Record<HatchedStageId, Head>;
  /** Size of each stage in the frame. */
  scale: Record<StageId, number>;
  /** Outline of the egg and height at which the shell splits when it hatches. */
  shell: { outline: string; splitAt: number };
};
