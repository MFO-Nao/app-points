"use client";

import { useEffect, useRef, type MouseEvent, type SyntheticEvent } from "react";
import type { Gift } from "@/data/pointsRepository";
import GivePointsForm from "./GivePointsForm";
import styles from "./give-points-sheet.module.css";
import { useAboveKeyboard } from "./useAboveKeyboard";

type GivePointsSheetProps = {
  open: boolean;
  /** Points are being saved: the button waits, so a double tap gives them only once. */
  busy: boolean;
  /** Why the last points could not be saved, or null. */
  error: string | null;
  onClose: () => void;
  onGive: (gift: Gift) => void;
};

/** « Donner des points » sheet: how many points and why, starting afresh each time it opens. */
export default function GivePointsSheet({
  open,
  busy,
  error,
  onClose,
  onGive,
}: GivePointsSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const pressedBackdrop = useRef(false);

  useAboveKeyboard(dialog, open);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      // Focus the title, not the first field: VoiceOver reads it first.
      title.current?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  // A tap on the backdrop lands on the dialog itself, outside its content.
  // It must start there too: a finger sliding off the slider ends its gesture on the backdrop.
  // While points are being saved, the sheet stays open: it must be able to say if they were not.
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget && pressedBackdrop.current && !busy) onClose();
  }

  // The Escape key (or a back gesture) asks the dialog to close: wait for the points too.
  function keepOpenWhileBusy(event: SyntheticEvent<HTMLDialogElement>) {
    if (busy) event.preventDefault();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="give-points-title"
      className={`group ${styles.sheet}`}
      onCancel={keepOpenWhileBusy}
      onClose={onClose}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={closeOnBackdrop}
    >
      <div
        aria-busy={busy}
        className="flex flex-col gap-3 px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] group-data-compact:gap-1 group-data-compact:pt-2 group-data-compact:pb-2"
      >
        <h2
          ref={title}
          id="give-points-title"
          tabIndex={-1}
          className="text-center text-xl font-extrabold outline-none group-data-compact:sr-only"
        >
          Donner des points
        </h2>
        {/* Mounted on opening, so that each gift starts afresh. */}
        {open && <GivePointsForm busy={busy} error={error} onGive={onGive} />}
      </div>
    </dialog>
  );
}
