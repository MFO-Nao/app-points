"use client";

import BottomSheet from "@/components/ui/BottomSheet";
import NewDot from "./NewDot";

/** A line of the sheet: what it opens, and its state, read by VoiceOver after the name. */
export type PrepareItem = {
  label: string;
  state: string;
  /** Why it does nothing now, if so: announced as disabled, it stays in reach of VoiceOver. */
  blocked?: string | null;
  /** Something new behind it, shown as a dot: the state says it to VoiceOver. */
  dot?: boolean;
  onOpen: () => void;
};

type PrepareSheetProps = {
  open: boolean;
  items: PrepareItem[];
  onClose: () => void;
};

/**
 * What the parent prepares for the child (US-47), behind « ＋ »: launching a mission, the
 * routines, the wardrobe. Each line tells its state, and opens its own sheet.
 */
export default function PrepareSheet({ open, items, onClose }: PrepareSheetProps) {
  return (
    <BottomSheet open={open} title="Préparer" busy={false} onClose={onClose}>
      <ul className="flex flex-col gap-2">
        {items.map(({ label, state, blocked, dot, onOpen }) => {
          const stateId = `prepare-${label}`.replace(/\W+/g, "-");
          return (
            <li key={label}>
              <button
                type="button"
                aria-label={label}
                aria-describedby={stateId}
                aria-disabled={blocked ? true : undefined}
                onClick={() => {
                  if (!blocked) onOpen();
                }}
                className="bg-foreground/5 flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-left text-lg font-extrabold active:scale-[0.98] aria-disabled:opacity-60 aria-disabled:active:scale-100"
              >
                <span aria-hidden="true">{label}</span>
                {dot && <NewDot />}
                <span
                  id={stateId}
                  className="text-foreground/70 ml-auto text-right text-sm font-bold"
                >
                  {blocked ?? state}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}
