"use client";

import { useState } from "react";
import RoutineIcon from "@/components/routine/RoutineIcon";
import BottomSheet from "@/components/ui/BottomSheet";
import { PRIMARY } from "@/components/ui/formStyles";
import { pointsText } from "@/components/ui/pointsText";
import { MAX_ROUTINES } from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import type { Routine, RoutineDraft } from "@/data/routinesRepository";
import { daysLabel, timeLabel } from "@/domain/routine";
import { DATA_MESSAGES } from "@/features/messages/dataMessages";
import RoutineForm from "./RoutineForm";
import { routinesOf, useRoutines } from "./RoutinesContext";
import { deleteMessage, saveMessage } from "./routinesMessages";

type RoutinesSheetProps = { child: Child; open: boolean; onClose: () => void };

/** What the sheet shows: the list, a routine being written, or a deletion to confirm. */
type View =
  { kind: "list" } | { kind: "form"; routine?: Routine } | { kind: "delete"; routine: Routine };

const LIST: View = { kind: "list" };

/** « Routines » sheet: a child's routines, to add, change or delete (US-44). */
export default function RoutinesSheet({ child, open, onClose }: RoutinesSheetProps) {
  const routines = useRoutines();
  const [view, setView] = useState<View>(LIST);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mine = routinesOf(routines.state, child.id);
  const full = mine.length >= MAX_ROUTINES;

  function show(next: View) {
    setError(null);
    setView(next);
  }

  function close() {
    // The sheet opens on the list next time, with nothing left from now.
    show(LIST);
    onClose();
  }

  async function save(draft: RoutineDraft) {
    if (view.kind !== "form") return;
    setBusy(true);
    setError(null);
    const result = view.routine
      ? await routines.update(view.routine.id, draft)
      : await routines.add(child.id, draft);
    setBusy(false);
    if (result.ok) return show(LIST);
    setError(saveMessage(result.reason, child.firstName, MAX_ROUTINES));
  }

  async function remove(routine: Routine) {
    setBusy(true);
    setError(null);
    const result = await routines.remove(routine.id);
    setBusy(false);
    if (result.ok) return show(LIST);
    setError(deleteMessage(result.reason));
  }

  const title =
    view.kind === "form"
      ? view.routine
        ? "Modifier la routine"
        : "Nouvelle routine"
      : `Routines de ${child.firstName}`;

  return (
    <BottomSheet open={open} title={title} busy={busy} onClose={close}>
      {view.kind === "form" && (
        <div className="flex flex-col gap-3">
          <RoutineForm
            routine={view.routine}
            busy={busy}
            error={error}
            onSave={(draft) => void save(draft)}
          />
          <button
            type="button"
            onClick={() => show(LIST)}
            disabled={busy}
            className="min-h-11 font-bold underline underline-offset-4"
          >
            Retour
          </button>
        </div>
      )}
      {view.kind === "delete" && (
        <div className="flex flex-col gap-4 text-center">
          <p className="text-lg font-bold">Supprimer « {view.routine.name} » ?</p>
          <p className="text-foreground/70">
            Les points déjà gagnés avec cette routine restent à {child.firstName}.
          </p>
          {error && (
            <p role="alert" className="text-danger font-bold">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => void remove(view.routine)}
            disabled={busy}
            className="bg-danger text-background min-h-14 w-full rounded-2xl text-lg font-extrabold active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? "Suppression…" : "Supprimer"}
          </button>
          <button
            type="button"
            onClick={() => show(LIST)}
            disabled={busy}
            className="min-h-11 font-bold underline underline-offset-4"
          >
            Annuler
          </button>
        </div>
      )}
      {view.kind === "list" && (
        <div className="flex flex-col gap-4">
          {routines.state.status === "failed" && (
            <p role="alert" className="text-danger text-center font-bold">
              {DATA_MESSAGES[routines.state.reason]}{" "}
              <button
                type="button"
                onClick={routines.reload}
                className="min-h-11 underline underline-offset-4"
              >
                Réessayer
              </button>
            </p>
          )}
          {routines.state.status === "ready" && mine.length === 0 && (
            <p className="text-foreground/70 text-center">
              Pas encore de routine. Prépare les petites habitudes de {child.firstName}, elles
              apparaîtront sous sa créature à l&apos;heure choisie.
            </p>
          )}
          {mine.length > 0 && (
            <ul className="flex flex-col gap-2" aria-label="Routines">
              {mine.map((routine) => (
                <li key={routine.id} className="bg-surface flex items-center gap-3 rounded-2xl p-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white">
                    <RoutineIcon icon={routine.icon} size={32} />
                  </span>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="truncate font-extrabold">{routine.name}</p>
                    <p className="text-foreground/70 text-sm">
                      {daysLabel(routine.days)} · {timeLabel(routine.startsMinutes)} –{" "}
                      {timeLabel(routine.endsMinutes)} · {pointsText(routine.points)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => show({ kind: "form", routine })}
                    aria-label={`Modifier ${routine.name}`}
                    className="min-h-11 shrink-0 px-1 font-bold underline underline-offset-4"
                  >
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() => show({ kind: "delete", routine })}
                    aria-label={`Supprimer ${routine.name}`}
                    className="text-danger flex size-11 shrink-0 items-center justify-center text-2xl font-extrabold"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => !full && show({ kind: "form" })}
            aria-disabled={full}
            aria-describedby={full ? "routines-full" : undefined}
            className={`${PRIMARY} aria-disabled:opacity-50`}
          >
            Nouvelle routine
          </button>
          {full && (
            <p id="routines-full" className="text-foreground/70 -mt-2 text-center text-sm">
              {MAX_ROUTINES} routines : c&apos;est le maximum.
            </p>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
