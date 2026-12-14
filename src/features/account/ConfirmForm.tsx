"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { INPUT } from "@/components/ui/formStyles";
import type { EraseFailure, EraseResult } from "@/data/accountRepository";
import { isConfirmedBy } from "@/domain/confirmation";

const MESSAGES: Record<EraseFailure, string> = {
  network: "Pas de connexion. Vérifie le réseau et réessaie.",
  unknown: "Un problème est survenu. Réessaie dans un instant.",
};

type ConfirmFormProps = {
  /** What to type to confirm, in capitals. */
  word: string;
  /** What the button does, for example « Tout effacer ». */
  action: string;
  busyLabel: string;
  erase: () => Promise<EraseResult>;
  onDone: () => void;
};

/**
 * Asks to type a word before erasing anything for good: a slip of the finger, or a child playing with
 * the phone, must not be enough.
 */
export default function ConfirmForm({ word, action, busyLabel, erase, onDone }: ConfirmFormProps) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  // Next.js keeps the screens it leaves, hidden, with their state. The word must not wait there,
  // already typed: coming back, a single tap would erase everything.
  useEffect(
    () => () => {
      setInput("");
      setError(null);
    },
    [],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!isConfirmedBy(word, input)) {
      setError(`Rien n'a changé : écris d'abord ${word}.`);
      field.current?.focus();
      return;
    }
    setError(null);
    setBusy(true);
    const result = await erase();
    setBusy(false);
    if (result.ok) onDone();
    else setError(MESSAGES[result.reason]);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="font-bold">Écris {word} pour confirmer</span>
        <input
          ref={field}
          type="text"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          readOnly={busy}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          aria-describedby={error ? "confirm-error" : undefined}
          className={INPUT}
        />
      </label>
      {error && (
        <p id="confirm-error" role="alert" className="text-danger font-bold">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="bg-danger text-background min-h-14 w-full rounded-2xl text-lg font-extrabold active:scale-[0.98] disabled:opacity-60"
      >
        {busy ? busyLabel : action}
      </button>
    </form>
  );
}
