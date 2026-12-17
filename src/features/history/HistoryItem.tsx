"use client";

import type { HistoryEntry } from "@/data/pointsRepository";
import { GIVER_LABELS, givenAtLabel, reasonLabel } from "./historyLabels";

type HistoryItemProps = {
  entry: HistoryEntry;
  now: Date;
  /** Shows « Annuler »: the point is this parent's and still within the undo window. */
  undoable: boolean;
  undoing: boolean;
  onUndo: () => void;
};

/** One point of a child's history: when, what, how many, and who gave it. */
export default function HistoryItem({ entry, now, undoable, undoing, onUndo }: HistoryItemProps) {
  const label = reasonLabel(entry);
  return (
    <li className="bg-surface flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold [overflow-wrap:anywhere]">{label}</span>
        <span className="text-foreground/70 text-sm">
          {givenAtLabel(new Date(entry.givenAt), now)} · {GIVER_LABELS[entry.by]}
        </span>
      </div>
      <span className="text-lg font-extrabold">+{entry.points}</span>
      {undoable && (
        <button
          type="button"
          onClick={onUndo}
          disabled={undoing}
          aria-label={`Annuler ${label}, +${entry.points}`}
          className="min-h-11 rounded-full border-2 border-current px-4 font-bold disabled:opacity-60"
        >
          Annuler
        </button>
      )}
    </li>
  );
}
