"use client";

import { useEffect, useRef, type MouseEvent, type SyntheticEvent } from "react";
import { CATEGORIES, type CategoryId } from "@/config/game";
import styles from "./give-points-sheet.module.css";

type GivePointsSheetProps = {
  open: boolean;
  /** Points are being saved: the categories wait, so a double tap gives them only once. */
  busy: boolean;
  /** Why the last points could not be saved, or null. */
  error: string | null;
  onClose: () => void;
  onGive: (categoryId: CategoryId) => void;
};

/** « Donner des points » sheet: one big button per category of the game config. */
export default function GivePointsSheet({
  open,
  busy,
  error,
  onClose,
  onGive,
}: GivePointsSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      // Focus the title, not the first category: no button looks selected, and VoiceOver reads the title.
      title.current?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  // A tap on the backdrop lands on the dialog itself, outside its content.
  // While points are being saved, the sheet stays open: it must be able to say if they were not.
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget && !busy) onClose();
  }

  // The Escape key (or a back gesture) asks the dialog to close: wait for the points too.
  function keepOpenWhileBusy(event: SyntheticEvent<HTMLDialogElement>) {
    if (busy) event.preventDefault();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="give-points-title"
      className={styles.sheet}
      onCancel={keepOpenWhileBusy}
      onClose={onClose}
      onClick={closeOnBackdrop}
    >
      <div
        aria-busy={busy}
        className="flex flex-col gap-3 px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <h2
          ref={title}
          id="give-points-title"
          tabIndex={-1}
          className="text-center text-xl font-extrabold outline-none"
        >
          Donner des points
        </h2>
        {error && (
          <p role="alert" className="text-danger text-center font-bold">
            {error}
          </p>
        )}
        <ul className="flex flex-col gap-3">
          {CATEGORIES.map((category) => (
            <li key={category.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => onGive(category.id)}
                className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-white px-5 text-left text-lg font-bold active:scale-[0.98] disabled:opacity-60"
              >
                <span>{category.label}</span>
                <span className="text-foreground/60">+{category.points}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
