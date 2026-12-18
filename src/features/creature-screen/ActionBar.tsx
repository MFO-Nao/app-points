"use client";

import NewDot from "./NewDot";

type ActionBarProps = {
  onGive: () => void;
  onPrepare: () => void;
  /** What « ＋ » opens, read by VoiceOver: « Préparer : mission, routines, garde-robe ». */
  prepareLabel: string;
  /** Something new behind « ＋ » (an accessory unlocked), shown as a dot. */
  dot: boolean;
};

/**
 * The actions under the thumb (US-47), fixed at the bottom of the creature's screen while it
 * scrolls: giving points first, and « ＋ » for what the parent prepares.
 */
export default function ActionBar({ onGive, onPrepare, prepareLabel, dot }: ActionBarProps) {
  return (
    <div
      data-testid="action-bar"
      className="bg-background sticky bottom-0 z-10 -mx-6 mt-auto flex w-[calc(100%+3rem)] gap-3 px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <button
        type="button"
        onClick={onGive}
        className="bg-foreground text-background min-h-14 flex-1 rounded-2xl text-lg font-extrabold active:scale-[0.98]"
      >
        Donner des points
      </button>
      <button
        type="button"
        onClick={onPrepare}
        aria-label={prepareLabel}
        className="relative flex min-h-14 min-w-14 items-center justify-center rounded-2xl border-2 border-current text-3xl font-extrabold active:scale-[0.98]"
      >
        <span aria-hidden="true">+</span>
        {dot && (
          <span className="absolute -top-1.5 -right-1.5">
            <NewDot />
          </span>
        )}
      </button>
    </div>
  );
}
