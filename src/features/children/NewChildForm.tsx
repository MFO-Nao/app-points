"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { INPUT, PRIMARY } from "@/components/ui/formStyles";
import { PALETTES, SPECIES, type PaletteId, type SpeciesId } from "@/config/game";
import { childrenRepository } from "@/data/childrenRepository";
import { FIRST_NAME_MAX_LENGTH } from "@/domain/child";
import { useChildren } from "./ChildrenContext";
import { NEW_CHILD_MESSAGES } from "./childrenMessages";
import ColorPicker from "./ColorPicker";
import EggPicker from "./EggPicker";
import EggPortrait from "./EggPortrait";

/**
 * First name, egg and color, with the chosen egg as a large preview. Nothing here may say which
 * species hides in an egg: the child finds out when it hatches.
 */
export default function NewChildForm() {
  const router = useRouter();
  const { added } = useChildren();
  const [firstName, setFirstName] = useState("");
  const [species, setSpecies] = useState<SpeciesId>(SPECIES[0].id);
  const [color, setColor] = useState<PaletteId>(PALETTES[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await childrenRepository.addChild({ firstName, species, color });
    if (!result.ok) {
      setBusy(false);
      return setError(NEW_CHILD_MESSAGES[result.reason]);
    }
    added(result.value);
    // The router keeps this page, hidden, as it is (cacheComponents' Activity): the next egg starts
    // from a fresh form, not from this one still busy.
    setFirstName("");
    setSpecies(SPECIES[0].id);
    setColor(PALETTES[0].id);
    setBusy(false);
    router.push("/");
  }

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
        <h1 className="text-3xl font-extrabold tracking-tight">Nouvel œuf</h1>
      </header>

      <form onSubmit={submit} className="flex flex-1 flex-col gap-6" noValidate>
        <div data-testid="egg-preview" className="mx-auto w-40">
          <EggPortrait species={species} color={color} />
        </div>
        <label className="flex flex-col gap-2">
          <span className="font-bold">Prénom</span>
          <input
            type="text"
            name="first-name"
            autoComplete="off"
            autoCapitalize="words"
            maxLength={FIRST_NAME_MAX_LENGTH + 10}
            required
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            className={INPUT}
          />
        </label>
        <EggPicker value={species} color={color} onChange={setSpecies} />
        <ColorPicker value={color} onChange={setColor} />
        {error && (
          <p role="alert" className="text-danger text-center font-bold">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${PRIMARY} mt-auto`}>
          {busy ? "Création…" : "Créer l'œuf"}
        </button>
      </form>
    </main>
  );
}
