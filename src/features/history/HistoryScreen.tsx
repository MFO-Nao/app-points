"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PRIMARY, SECONDARY } from "@/components/ui/formStyles";
import { UNDO_WINDOW_MINUTES } from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import { pointsRepository, type HistoryEntry } from "@/data/pointsRepository";
import type { DataFailure } from "@/data/result";
import { canUndo, undoTimeLeft } from "@/domain/undo";
import { totalOf, usePoints } from "@/features/points/PointsContext";
import { DATA_MESSAGES } from "@/features/messages/dataMessages";
import { POINTS_UNDO_MESSAGES } from "@/features/points/pointsMessages";
import HistoryItem from "./HistoryItem";
import { isUndoableKind } from "./historyLabels";

type HistoryState =
  | { status: "loading" }
  | { status: "failed"; reason: DataFailure }
  | { status: "ready"; entries: HistoryEntry[]; hasMore: boolean };

/** Only the parent who gave a point may undo it, within the window (the database checks it too). */
function showsUndo(entry: HistoryEntry, now: Date): boolean {
  return (
    entry.by === "me" &&
    isUndoableKind(entry) &&
    canUndo(new Date(entry.givenAt), now, UNDO_WINDOW_MINUTES)
  );
}

/** A child's points, newest first; a point just given by mistake can be undone for a while. */
export default function HistoryScreen({ child }: { child: Child }) {
  const points = usePoints();
  const [state, setState] = useState<HistoryState>({ status: "loading" });
  const [pages, setPages] = useState(1);
  const [now, setNow] = useState(() => new Date());
  const [undoing, setUndoing] = useState<string | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);
  // Only the latest read is shown, so a slow older answer never replaces a newer one.
  const latest = useRef(0);

  const load = useCallback(
    async (count: number, silent: boolean) => {
      const request = ++latest.current;
      const entries: HistoryEntry[] = [];
      let hasMore = false;
      for (let page = 0; page < count; page++) {
        const result = await pointsRepository.listHistory(child.id, page);
        if (request !== latest.current) return;
        if (!result.ok) {
          // A background read that fails keeps the list on screen.
          return setState((current) =>
            silent && current.status === "ready"
              ? current
              : { status: "failed", reason: result.reason },
          );
        }
        entries.push(...result.value.entries);
        hasMore = result.value.hasMore;
        if (!hasMore) break;
      }
      setNow(new Date());
      setState({ status: "ready", entries, hasMore });
    },
    [child.id],
  );

  // Read again whenever the child's total moves: points given or undone, here or on the other phone.
  const total = points.state.status === "ready" ? totalOf(points.state.totals, child.id) : null;
  const shown = useRef(pages);
  useEffect(() => {
    shown.current = pages;
  }, [pages]);
  useEffect(() => {
    void load(shown.current, true);
  }, [load, total]);

  // The « Annuler » buttons go away by themselves once their window is over.
  useEffect(() => {
    if (state.status !== "ready") return;
    // The buttons shown now; each one's time left is measured from this moment, since `now` may
    // date from an earlier render (0 when its window is already over: it goes at once).
    const left = state.entries
      .filter((entry) => showsUndo(entry, now))
      .map((entry) => undoTimeLeft(new Date(entry.givenAt), new Date(), UNDO_WINDOW_MINUTES));
    if (left.length === 0) return;
    const timer = setTimeout(() => setNow(new Date()), Math.min(...left) + 50);
    return () => clearTimeout(timer);
  }, [state, now]);

  function showMore() {
    setPages(pages + 1);
    void load(pages + 1, true);
  }

  async function undo(entry: HistoryEntry) {
    setUndoing(entry.id);
    setUndoError(null);
    const result = await points.undo(entry.id);
    setUndoing(null);
    if (!result.ok) {
      setUndoError(POINTS_UNDO_MESSAGES[result.reason]);
      if (result.reason === "too-late") setNow(new Date());
      return;
    }
    setState((current) =>
      current.status === "ready"
        ? { ...current, entries: current.entries.filter((other) => other.id !== entry.id) }
        : current,
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="flex w-full items-center gap-2">
        <Link
          href={`/enfants/${child.id}`}
          aria-label={`Retour à ${child.firstName}`}
          className="-ml-3 flex min-h-11 min-w-11 items-center justify-center text-3xl font-extrabold"
        >
          ‹
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Historique de {child.firstName}</h1>
      </header>

      {undoError && (
        <p role="alert" className="text-danger text-center font-bold">
          {undoError}
        </p>
      )}

      {state.status === "loading" ? (
        <div className="flex-1" aria-busy="true" />
      ) : state.status === "failed" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <p role="alert" className="text-danger text-lg font-bold">
            {DATA_MESSAGES[state.reason]}
          </p>
          <button
            type="button"
            onClick={() => {
              setState({ status: "loading" });
              void load(pages, false);
            }}
            className={PRIMARY}
          >
            Réessayer
          </button>
        </div>
      ) : state.entries.length === 0 ? (
        <p className="flex flex-1 items-center justify-center text-center text-lg">
          Pas encore de points pour {child.firstName}.
        </p>
      ) : (
        <>
          <ul className="flex flex-col gap-3" aria-label={`Points de ${child.firstName}`}>
            {state.entries.map((entry) => (
              <HistoryItem
                key={entry.id}
                entry={entry}
                now={now}
                undoable={showsUndo(entry, now)}
                undoing={undoing === entry.id}
                onUndo={() => void undo(entry)}
              />
            ))}
          </ul>
          {state.hasMore && (
            <button type="button" onClick={showMore} className={`${SECONDARY} self-center`}>
              Voir plus
            </button>
          )}
        </>
      )}
    </main>
  );
}
