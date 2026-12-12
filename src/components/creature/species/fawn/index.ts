import type { SpeciesDrawing } from "../types";
import FawnBody, { FAWN_HEADS } from "./FawnBody";
import FawnEgg, { FAWN_SHELL } from "./FawnEgg";

/** On four slender legs; they get longer while its antlers branch out. */
export const fawn: SpeciesDrawing = {
  Egg: FawnEgg,
  Body: FawnBody,
  heads: FAWN_HEADS,
  // The adult is the tallest drawing: its antlers must stay in the frame.
  scale: { egg: 0.95, baby: 0.8, small: 0.81, big: 0.82, adult: 0.83 },
  shell: { outline: FAWN_SHELL, splitAt: -64 },
};
