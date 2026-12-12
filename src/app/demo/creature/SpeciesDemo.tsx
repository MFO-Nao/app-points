"use client";

import { useState } from "react";
import Creature from "@/components/creature/Creature";
import HatchingEgg from "@/components/creature/HatchingEgg";
import { ACCESSORIES, PALETTES, SPECIES, STAGES, type SpeciesId } from "@/config/game";

/** Drawings in each row: every stage, with the cracked egg after the plain one. */
const [EGG, ...HATCHED] = STAGES;
const DRAWINGS = [
  { id: "egg", stage: EGG.id, cracked: false, caption: EGG.label },
  { id: "cracked-egg", stage: EGG.id, cracked: true, caption: "Bientôt l'éclosion" },
  ...HATCHED.map(({ id, label }) => ({ id, stage: id, cracked: false, caption: label })),
];

/** Each accessory alone, then everything that can be worn together: one outfit per hat. */
const OUTFITS = [
  ...ACCESSORIES.map(({ id, label }) => ({ title: label, worn: [id] })),
  ...ACCESSORIES.filter(({ slot }) => slot === "hat").map((hat) => ({
    title: `Tenue complète, ${hat.label.toLowerCase()}`,
    worn: ACCESSORIES.filter(({ id, slot }) => slot !== "hat" || id === hat.id).map(({ id }) => id),
  })),
];

/**
 * One species at a time, at every stage and in every color, and its hatching to replay. Nothing is
 * drawn until one is picked: the three together would animate about two hundred creatures at once,
 * on top of the V2 ones below, which is a lot for an iPhone.
 */
export default function SpeciesDemo() {
  const [species, setSpecies] = useState<SpeciesId | null>(null);
  // Number of replays: a new key plays the hatching again. 0 before the first one.
  const [hatchings, setHatchings] = useState(0);

  return (
    <section aria-labelledby="species" className="flex flex-col gap-4">
      <h2 id="species" className="text-xl font-bold">
        Nouvelles espèces
      </h2>
      <p className="text-foreground/70">Choisis une espèce pour la voir à tous les stades.</p>
      <div role="radiogroup" aria-labelledby="species" className="grid grid-cols-3 gap-3">
        {SPECIES.map(({ id, label, eggLabel }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === species}
            onClick={() => {
              setSpecies(id);
              setHatchings(0);
            }}
            className={`min-h-11 rounded-2xl border-4 bg-white px-2 py-2 active:scale-95 ${
              id === species ? "border-foreground" : "border-white"
            }`}
          >
            <span className="block font-bold">{label}</span>
            <span className="text-foreground/70 block text-sm">{eggLabel}</span>
          </button>
        ))}
      </div>
      {species && (
        <>
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => setHatchings((count) => count + 1)}
              className="bg-foreground text-background min-h-11 rounded-2xl px-5 font-bold"
            >
              Voir cette éclosion
            </button>
            {hatchings > 0 && (
              <HatchingEgg
                key={hatchings}
                species={species}
                color={PALETTES[0].id}
                className="w-full max-w-xs"
              />
            )}
          </div>
          {PALETTES.map((palette) => (
            <div key={palette.id}>
              <h3 className="mb-2 font-bold">{palette.label}</h3>
              <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {DRAWINGS.map(({ id, stage, cracked, caption }) => (
                  <li key={id}>
                    <figure className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 p-2">
                      <Creature
                        species={species}
                        stage={stage}
                        color={palette.id}
                        cracked={cracked}
                        interactive
                        className="w-full"
                      />
                      <figcaption className="text-foreground/70 text-center text-sm">
                        {caption}
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <h3 className="mt-4 text-lg font-bold">Avec accessoires</h3>
          {OUTFITS.map(({ title, worn }) => (
            <div key={title}>
              <h4 className="mb-2 font-bold">{title}</h4>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {HATCHED.map(({ id, label }) => (
                  <li key={id}>
                    <figure className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 p-2">
                      <Creature
                        species={species}
                        stage={id}
                        color={PALETTES[0].id}
                        accessories={worn}
                        interactive
                        className="w-full"
                      />
                      <figcaption className="text-foreground/70 text-sm">{label}</figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
