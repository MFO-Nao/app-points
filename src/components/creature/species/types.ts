import type { ComponentType } from "react";
import type { Palette, StageId } from "@/config/game";

/** Stages after hatching: those with a body. */
export type HatchedStageId = Exclude<StageId, "egg">;

export type EggProps = {
  palette: Palette;
  /** Shows a crack at the top: hatching is near. */
  cracked?: boolean;
};

export type BodyProps = { palette: Palette; stage: HatchedStageId };

/** Everything needed to draw a species, from its egg to the adult. All drawings stand on the origin. */
export type SpeciesDrawing = {
  Egg: ComponentType<EggProps>;
  Body: ComponentType<BodyProps>;
  /** Size of each stage in the frame. */
  scale: Record<StageId, number>;
  /** Outline of the egg and height at which the shell splits when it hatches. */
  shell: { outline: string; splitAt: number };
};
