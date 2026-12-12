import type { SpeciesId } from "@/config/game";
import { dragon } from "./dragon";
import { fawn } from "./fawn";
import { feline } from "./feline";
import type { SpeciesDrawing } from "./types";

/** The drawings of each species of the game: one that is missing here does not compile. */
export const SPECIES_DRAWINGS: Record<SpeciesId, SpeciesDrawing> = { feline, dragon, fawn };
