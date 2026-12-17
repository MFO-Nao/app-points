"use client";

import type { ReactNode } from "react";
import { FULL_HINT } from "./careMessages";

/** The bowl of « Nourrir ». */
const BOWL = (
  <svg viewBox="0 0 32 32" aria-hidden="true" className="h-7 w-7">
    <path
      d="M4,15 H28 C28,23 23,28 16,28 C9,28 4,23 4,15Z"
      fill="#f0997b"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M10,15 C10,10 13,8 16,9 C18,6 23,7 23,12 L23,15"
      fill="#fac775"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

/** A round care button: an icon over a word. Unavailable, it stays in place, greyed. */
function CareButton({
  icon,
  label,
  unavailable,
  name,
  busy,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  unavailable: boolean;
  /** What VoiceOver reads, when it says more than the word. */
  name?: string;
  busy: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-disabled={unavailable || busy}
      aria-busy={busy}
      aria-label={name}
      className="flex min-h-11 w-24 flex-col items-center gap-1 rounded-3xl bg-white pt-2 pb-1.5 font-bold active:scale-95 aria-disabled:opacity-45 aria-disabled:active:scale-100"
    >
      <span className="bg-foreground/10 grid h-11 w-11 place-items-center rounded-full">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}

type Props = {
  /** The meals are read: until then, « Nourrir » waits, busy. */
  ready: boolean;
  /** The meals could not be read: the row offers to read them again. */
  failed: boolean;
  onReload: () => void;
  full: boolean;
  busy: boolean;
  error: string | null;
  onFeed: () => void;
};

/**
 * The creature's care (US-39): « Nourrir » feeds it, then waits, greyed, while it is full. Shown
 * once the egg has hatched: an egg needs no care.
 */
export default function CareRow({ ready, failed, onReload, full, busy, error, onFeed }: Props) {
  return (
    <section aria-label="Soins" className="flex w-full flex-col items-center gap-2">
      <div className="flex justify-center gap-3">
        <CareButton
          icon={BOWL}
          label="Nourrir"
          name={full ? "Nourrir, indisponible : ventre plein" : undefined}
          unavailable={full}
          busy={busy || (!ready && !failed)}
          onPress={onFeed}
        />
      </div>
      {full && (
        <p aria-hidden="true" className="text-foreground/70 text-center font-bold">
          {FULL_HINT}
        </p>
      )}
      {failed && (
        <p role="alert" className="text-danger text-center font-bold">
          Les repas n&apos;ont pas pu être lus.{" "}
          <button
            type="button"
            onClick={onReload}
            className="min-h-11 underline underline-offset-4"
          >
            Réessayer
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="text-danger text-center font-bold">
          {error}
        </p>
      )}
    </section>
  );
}
