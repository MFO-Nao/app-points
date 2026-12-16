"use client";

import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import styles from "./bottom-sheet.module.css";
import { useAboveKeyboard } from "./useAboveKeyboard";

type BottomSheetProps = {
  open: boolean;
  /** The title, read first by VoiceOver, and the sheet's name. */
  title: string;
  /** Something is being saved: the sheet stays open, so it can say if it was not. */
  busy: boolean;
  onClose: () => void;
  /** Mounted on opening only, so that each opening starts afresh. */
  children: ReactNode;
};

/**
 * A sheet that slides up from the thumb zone and stays above the iPhone's keyboard. A tap on the
 * backdrop, or the Escape key, closes it, except while something is being saved.
 */
export default function BottomSheet({ open, title, busy, onClose, children }: BottomSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();

  useAboveKeyboard(dialog, open);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      // Focus the title, not the first field: VoiceOver reads it first.
      heading.current?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  // A tap on the backdrop lands on the dialog itself, outside its content.
  // It must start there too: a finger sliding off a slider ends its gesture on the backdrop.
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget && pressedBackdrop.current && !busy) onClose();
  }

  // The Escape key (or a back gesture) asks the dialog to close: wait for the saving too.
  function keepOpenWhileBusy(event: SyntheticEvent<HTMLDialogElement>) {
    if (busy) event.preventDefault();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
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
          ref={heading}
          id={titleId}
          tabIndex={-1}
          className="text-center text-xl font-extrabold outline-none group-data-compact:sr-only"
        >
          {title}
        </h2>
        {open && children}
      </div>
    </dialog>
  );
}
