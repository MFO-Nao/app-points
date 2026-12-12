import type { SpeciesDrawing } from "../types";
import FelineBody, { FELINE_HEADS } from "./FelineBody";
import FelineEgg, { FELINE_SHELL } from "./FelineEgg";

/** Sits up straight; its ears grow, its chest fills out and its tail becomes a plume. */
export const feline: SpeciesDrawing = {
  Egg: FelineEgg,
  Body: FelineBody,
  heads: FELINE_HEADS,
  scale: { egg: 0.95, baby: 0.78, small: 0.82, big: 0.86, adult: 0.88 },
  shell: { outline: FELINE_SHELL, splitAt: -62 },
};
