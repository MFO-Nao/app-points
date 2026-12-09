"use client";

import { useState, type FormEvent } from "react";
import { INPUT, PRIMARY, SECONDARY } from "@/components/ui/formStyles";
import { APP_NAME } from "@/config/theme";
import { familyRepository, type Family } from "@/data/familyRepository";
import { FAMILY_CODE_LENGTH } from "@/domain/family";
import FamilyCodeCard from "./FamilyCodeCard";
import { FAMILY_MESSAGES } from "./familyMessages";

/**
 * First visit of a parent without a family: create one (then share its code),
 * or join the other parent's family with the code they shared.
 */
export default function FamilySetupScreen({ onReady }: { onReady: (family: Family) => void }) {
  const [step, setStep] = useState<"choose" | "join">("choose");
  const [created, setCreated] = useState<Family | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    const result = await familyRepository.createFamily();
    if (!result.ok && result.reason === "already-in-family") {
      // An earlier tap created the family but its answer was lost: show that family.
      const existing = await familyRepository.loadMyFamily();
      setBusy(false);
      if (existing.ok && existing.value) return setCreated(existing.value);
      return setError(FAMILY_MESSAGES[existing.ok ? "unknown" : existing.reason]);
    }
    setBusy(false);
    if (result.ok) setCreated(result.value);
    else setError(FAMILY_MESSAGES[result.reason]);
  }

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await familyRepository.joinFamily(code);
    setBusy(false);
    if (result.ok) onReady(result.value);
    else setError(FAMILY_MESSAGES[result.reason]);
  }

  function showStep(next: "choose" | "join") {
    setStep(next);
    setError(null);
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-10">
      <header className="flex flex-col gap-2 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight">{APP_NAME}</h1>
        <p className="text-foreground/70 text-lg">
          {created ? "Ta famille est créée" : "Ta famille"}
        </p>
      </header>

      {created ? (
        <div className="flex flex-col gap-6">
          <p className="text-center text-lg">
            Donne ce code à l&apos;autre parent pour qu&apos;il rejoigne la famille.
          </p>
          <FamilyCodeCard code={created.code} />
          <button type="button" onClick={() => onReady(created)} className={PRIMARY}>
            Continuer
          </button>
        </div>
      ) : step === "choose" ? (
        <div className="flex flex-col gap-4">
          <p className="text-center text-lg">
            Les deux parents partagent la même famille et les mêmes enfants.
          </p>
          <button type="button" onClick={create} disabled={busy} className={PRIMARY}>
            {busy ? "Création…" : "Créer notre famille"}
          </button>
          <button type="button" onClick={() => showStep("join")} className={SECONDARY}>
            J&apos;ai un code
          </button>
        </div>
      ) : (
        <form onSubmit={join} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-2">
            <span className="font-bold">Code donné par l&apos;autre parent</span>
            <input
              type="text"
              name="family-code"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={FAMILY_CODE_LENGTH + 2}
              required
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className={`${INPUT} text-center font-mono text-2xl tracking-[0.3em] uppercase`}
            />
          </label>
          <button type="submit" disabled={busy} className={PRIMARY}>
            {busy ? "Vérification…" : "Rejoindre la famille"}
          </button>
          <button type="button" onClick={() => showStep("choose")} className={SECONDARY}>
            Retour
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-danger text-center font-bold">
          {error}
        </p>
      )}
    </main>
  );
}
