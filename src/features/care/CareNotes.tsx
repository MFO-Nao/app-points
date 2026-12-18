"use client";

import { FULL_HINT } from "./careMessages";

type Props = {
  /** The meals could not be read: offers to read them again. */
  failed: boolean;
  onReload: () => void;
  full: boolean;
  error: string | null;
  asleep: boolean;
  sleepError: string | null;
};

/** What the care buttons of the scene have to say, written just under the scene (US-49). */
export default function CareNotes({ failed, onReload, full, error, asleep, sleepError }: Props) {
  if (!(full && !asleep) && !failed && !(error && !asleep) && !sleepError) return null;
  return (
    <div className="flex w-full flex-col items-center gap-1">
      {full && !asleep && (
        <p aria-hidden="true" className="text-foreground/70 text-center text-sm font-bold">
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
    </div>
  );
}
