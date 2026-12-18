"use client";

import type { ReactNode } from "react";
import { theme } from "@/config/theme";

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

/** The moon of « Dormir ». */
const MOON = (
  <svg viewBox="0 0 32 32" aria-hidden="true" className="h-7 w-7">
    <path
      d="M20,5 C13,6 9,11 9,17 C9,23 14,28 20,28 C23,28 25,27 27,25 C20,25 15,20 15,14 C15,10 17,7 20,5Z"
      fill={theme.night.star}
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

/** The sun of « Réveiller ». */
const SUN = (
  <svg viewBox="0 0 32 32" aria-hidden="true" className="h-7 w-7">
    <path
      d="M16,3 V6 M16,26 V29 M3,16 H6 M26,16 H29 M6.8,6.8 L9,9 M23,23 L25.2,25.2 M6.8,25.2 L9,23 M23,9 L25.2,6.8"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle
      cx="16"
      cy="16"
      r="6.5"
      fill={theme.night.star}
      stroke="currentColor"
      strokeWidth="2.2"
    />
  </svg>
);

/** A round care button of the scene (US-49): a 48 px disc, named below. Unavailable, it stays greyed. */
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
      className="pointer-events-auto flex w-16 flex-col items-center gap-0.5 text-sm font-bold active:scale-95 aria-disabled:opacity-45 aria-disabled:active:scale-100"
    >
      <span className="bg-surface grid size-12 place-items-center rounded-full shadow-sm">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}

type Props = {
  /** The meals are read: until then, « Nourrir » waits, busy. */
  ready: boolean;
  /** The meals could not be read: « Nourrir » waits, and the scene says so below. */
  failed: boolean;
  full: boolean;
  busy: boolean;
  onFeed: () => void;
  /** The creature sleeps (US-41): « Nourrir » is hidden, and « Dormir » becomes « Réveiller ». */
  asleep: boolean;
  /** The sleeps are read: until then, « Dormir » waits, busy. */
  sleepReady: boolean;
  onSleep: () => void;
};

/**
 * The creature's care, in its scene (US-49): « Nourrir » on the left feeds it, then waits, greyed,
 * while it is full (US-39); « Dormir » on the right puts it to bed, and becomes « Réveiller » in
 * the same place (US-41). Shown once the egg has hatched: an egg needs no care. What they say
 * (full, errors) is written under the scene, by CareNotes.
 */
export default function CareRow({
  ready,
  failed,
  full,
  busy,
  onFeed,
  asleep,
  sleepReady,
  onSleep,
}: Props) {
  return (
    <section
      aria-label="Soins"
      className="pointer-events-none absolute inset-x-0 top-[18%] z-10 flex justify-between"
    >
      {!asleep && (
        <CareButton
          icon={BOWL}
          label="Nourrir"
          name={full ? "Nourrir, indisponible : ventre plein" : undefined}
          unavailable={full}
          busy={busy || (!ready && !failed)}
          onPress={onFeed}
        />
      )}
      <span className="ml-auto">
        <CareButton
          icon={asleep ? SUN : MOON}
          label={asleep ? "Réveiller" : "Dormir"}
          unavailable={false}
          busy={!sleepReady}
          onPress={onSleep}
        />
      </span>
    </section>
  );
}
