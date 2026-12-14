"use client";

import Link from "next/link";
import { SECONDARY } from "@/components/ui/formStyles";
import { authRepository } from "@/data/authRepository";
import { MAX_PARENTS_PER_FAMILY } from "@/domain/family";
import FamilyCodeCard from "@/features/family/FamilyCodeCard";
import { useFamily } from "@/features/family/FamilyContext";
import SoundToggle from "@/features/sound/SoundToggle";
import SettingsRow from "./SettingsRow";

/** The family code to share with the other parent, the sounds, the family's data, and sign-out. */
export default function SettingsScreen() {
  const family = useFamily();
  const parents =
    family.parentCount >= MAX_PARENTS_PER_FAMILY
      ? `${family.parentCount} parents dans la famille.`
      : "1 parent pour l'instant. Partage le code avec l'autre parent.";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center gap-2">
        <Link
          href="/"
          aria-label="Retour à l'accueil"
          className="-ml-3 flex min-h-11 min-w-11 items-center justify-center text-3xl font-extrabold"
        >
          ‹
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Réglages</h1>
      </header>

      <section aria-labelledby="family-title" className="flex flex-col gap-3">
        <h2 id="family-title" className="text-xl font-extrabold">
          Famille
        </h2>
        <FamilyCodeCard code={family.code} />
        <p className="text-foreground/70" data-testid="parent-count">
          {parents}
        </p>
      </section>

      <section aria-labelledby="sound-title" className="flex flex-col gap-3">
        <h2 id="sound-title" className="text-xl font-extrabold">
          Sons
        </h2>
        <SoundToggle />
      </section>

      <section aria-labelledby="data-title" className="flex flex-col gap-3">
        <h2 id="data-title" className="text-xl font-extrabold">
          Données
        </h2>
        <SettingsRow href="/reglages/remise-a-zero" title="Remettre à zéro">
          Effacer les enfants et leurs points
        </SettingsRow>
        <SettingsRow href="/reglages/suppression-compte" title="Supprimer mon compte">
          Effacer ton adresse e-mail et tes données
        </SettingsRow>
      </section>

      <button
        type="button"
        onClick={() => authRepository.signOut()}
        className={`${SECONDARY} text-foreground/70 mt-auto`}
      >
        Se déconnecter
      </button>
    </main>
  );
}
