import type { Species, STAGES } from "../../src/config/game";

/** Accessible name of a creature: its kind of egg before hatching, its species after. */
export function creatureName(
  species: Species,
  color: { label: string },
  stage: (typeof STAGES)[number],
  { cracked = false } = {},
): string {
  const told = stage.id === "egg" ? species.eggLabel : species.label;
  const crack = cracked ? ", œuf qui va bientôt éclore" : "";
  return `Créature ${color.label.toLowerCase()}, stade ${stage.label.toLowerCase()}, ${told.toLowerCase()}${crack}`;
}
