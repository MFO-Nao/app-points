"use client";

import type { ReactNode } from "react";
import { theme } from "@/config/theme";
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
      className="bg-surface flex min-h-11 w-24 flex-col items-center gap-1 rounded-3xl pt-2 pb-1.5 font-bold active:scale-95 aria-disabled:opacity-45 aria-disabled:active:scale-100"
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
  /** The creature sleeps (US-41): « Nourrir » is hidden, and « Dormir » becomes « Réveiller ». */
  asleep: boolean;
  /** The sleeps are read: until then, « Dormir » waits, busy. */
  sleepReady: boolean;
  sleepError: string | null;
  onSleep: () => void;
};

/**
 * The creature's care: « Nourrir » feeds it, then waits, greyed, while it is full (US-39);
 * « Dormir » puts it to bed, « Réveiller » wakes it up (US-41). Shown once the egg has hatched: an
 * egg needs no care.
 */
export default function CareRow({
  ready,
  failed,
  onReload,
  full,
  busy,
  error,
  onFeed,
  asleep,
  sleepReady,
  sleepError,
  onSleep,
}: Props) {
  return (
    <section aria-label="Soins" className="flex w-full flex-col items-center gap-2">
      <div className="flex justify-center gap-3">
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
        <CareButton
          icon={asleep ? SUN : MOON}
          label={asleep ? "Réveiller" : "Dormir"}
          unavailable={false}
          busy={!sleepReady}
          onPress={onSleep}
        />
      </div>
      {full && !asleep && (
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
      {error && !asleep && (
        <p role="alert" className="text-danger text-center font-bold">
          {error}
        </p>
      )}
      {sleepError && (
        <p role="alert" className="text-danger text-center font-bold">
          {sleepError}
        </p>
      )}
    </section>
  );
}
