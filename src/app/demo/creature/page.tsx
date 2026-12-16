import type { Metadata } from "next";
import AccessoryIcon from "@/components/creature/AccessoryIcon";
import { ACCESSORIES } from "@/config/game";
import MissionDemo from "@/features/missions/MissionDemo";
import SpeciesDemo from "./SpeciesDemo";

export const metadata: Metadata = {
  title: "Démo créature",
};

/**
 * Every species at every stage, in every color and outfit, to review the creatures' look, and a
 * made-up mission to see it done or its time pass.
 */
export default function CreatureDemoPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight">Toutes les créatures</h1>
        <p className="text-foreground/70">Touche une créature pour la faire réagir.</p>
      </header>
      <SpeciesDemo />
      <MissionDemo />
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
    </main>
  );
}
