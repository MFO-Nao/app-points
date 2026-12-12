import type { Metadata } from "next";
import AccessoryIcon from "@/components/creature/AccessoryIcon";
import Creature from "@/components/creature/Creature";
import { ACCESSORIES, PALETTES, STAGES, type AccessoryId } from "@/config/game";
import CelebrationDemo from "@/features/celebration/CelebrationDemo";
import SpeciesDemo from "./SpeciesDemo";

export const metadata: Metadata = {
  title: "Démo créature",
};

/** Every stage in every color, and every accessory, to review the creature's look. */
export default function CreatureDemoPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight">Toutes les créatures</h1>
        <p className="text-foreground/70">Touche une créature pour la faire réagir.</p>
      </header>
      <SpeciesDemo />
      <div className="flex flex-col gap-3 border-t pt-8">
        <h2 className="text-xl font-bold">Créature actuelle de l&apos;app</h2>
        <CelebrationDemo />
      </div>
      <section aria-labelledby="accessories">
        <h2 id="accessories" className="mb-3 text-xl font-bold">
          Accessoires
        </h2>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {ACCESSORIES.map((accessory) => (
            <li key={accessory.id}>
              <figure className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 p-2">
                <AccessoryIcon id={accessory.id} decorative className="size-20" />
                <figcaption className="text-foreground/70 text-center text-sm">
                  {accessory.label} · {accessory.threshold} pts
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="dressed">
        <h2 id="dressed" className="mb-3 text-xl font-bold">
          Avec accessoires
        </h2>
        {[
          ...ACCESSORIES.map((accessory) => ({
            title: accessory.label,
            worn: [accessory.id] as AccessoryId[],
          })),
          {
            title: "Tenue complète",
            worn: ["bow", "flower", "crown", "glasses", "scarf"] as AccessoryId[],
          },
        ].map(({ title, worn }) => (
          <div key={title} className="mb-4">
            <h3 className="mb-2 font-bold">{title}</h3>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {STAGES.slice(1).map((stage) => (
                <li key={stage.id}>
                  <figure className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 p-2">
                    <Creature stage={stage.id} color="mint" accessories={worn} className="w-full" />
                    <figcaption className="text-foreground/70 text-sm">{stage.label}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {PALETTES.map((palette) => (
        <section key={palette.id} aria-labelledby={`palette-${palette.id}`}>
          <h2 id={`palette-${palette.id}`} className="mb-3 text-xl font-bold">
            {palette.label}
          </h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {STAGES.map((stage) => (
              <li key={stage.id}>
                <figure className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 p-2">
                  <Creature stage={stage.id} color={palette.id} interactive className="w-full" />
                  <figcaption className="text-foreground/70 text-sm">{stage.label}</figcaption>
                </figure>
              </li>
            ))}
            <li>
              <figure className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 p-2">
                <Creature
                  stage={STAGES[0].id}
                  color={palette.id}
                  cracked
                  interactive
                  className="w-full"
                />
                <figcaption className="text-foreground/70 text-sm">
                  Bientôt l&apos;éclosion
                </figcaption>
              </figure>
            </li>
          </ul>
        </section>
      ))}
    </main>
  );
}
