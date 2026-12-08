"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { CATEGORIES, type CategoryId } from "@/config/game";
import styles from "./give-points-sheet.module.css";

type GivePointsSheetProps = {
  open: boolean;
  onClose: () => void;
  onGive: (categoryId: CategoryId) => void;
};

/** « Donner des points » sheet: one big button per category of the game config. */
export default function GivePointsSheet({ open, onClose, onGive }: GivePointsSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  // One point per opening: a quick double tap must not give the points twice.
  const given = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      given.current = false;
      element.showModal();
      // Focus the title, not the first category: no button looks selected, and VoiceOver reads the title.
      title.current?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  function give(categoryId: CategoryId) {
    if (given.current) return;
    given.current = true;
    onGive(categoryId);
  }

  // A tap on the backdrop lands on the dialog itself, outside its content.
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="give-points-title"
      className={styles.sheet}
      onClose={onClose}
      onClick={closeOnBackdrop}
    >
      <div className="flex flex-col gap-3 px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <h2
          ref={title}
          id="give-points-title"
          tabIndex={-1}
          className="text-center text-xl font-extrabold outline-none"
        >
          Donner des points
        </h2>
        <ul className="flex flex-col gap-3">
          {CATEGORIES.map((category) => (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => give(category.id)}
                className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-white px-5 text-left text-lg font-bold active:scale-[0.98]"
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
