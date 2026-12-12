import type { SpeciesDrawing } from "../types";
import DragonBody, { DRAGON_HEADS } from "./DragonBody";
import DragonEgg, { DRAGON_SHELL } from "./DragonEgg";

/** Slender, without wings; its horns and ear fins grow, then its tail gets a crest. */
export const dragon: SpeciesDrawing = {
  Egg: DragonEgg,
  Body: DragonBody,
  heads: DRAGON_HEADS,
  scale: { egg: 0.92, baby: 0.78, small: 0.82, big: 0.86, adult: 0.88 },
  shell: { outline: DRAGON_SHELL, splitAt: -70 },
};
