import type { Metadata } from "next";
import Creature from "@/components/creature/Creature";
import { PALETTES, STAGES } from "@/config/game";
import CelebrationDemo from "@/features/celebration/CelebrationDemo";

export const metadata: Metadata = {
  title: "Démo créature",
};

/** Every stage in every color, to review the creature's look. */
export default function CreatureDemoPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold tracking-tight">Toutes les créatures</h1>
        <p className="text-foreground/70">Touche une créature pour la faire réagir.</p>
      </header>
      <CelebrationDemo />
      {PALETTES.map((palette) => (
        <section key={palette.id} aria-labelledby={`palette-${palette.id}`}>
          <h2 id={`palette-${palette.id}`} className="mb-3 text-xl font-bold">
            {palette.label}
          </h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {STAGES.map((stage) => (
              <li key={stage.id}>
                <figure className="flex flex-col items-center gap-1 rounded-2xl bg-white/70 p-2">
                  <Creature stage={stage.id} color={palette.id} interactive className="w-full" />
                  <figcaption className="text-foreground/70 text-sm">{stage.label}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
