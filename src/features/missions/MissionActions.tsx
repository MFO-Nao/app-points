"use client";

import { useId, useState } from "react";

type MissionActionsProps = {
  expired: boolean;
  /** The mission is being saved as done, relaunched, closed or withdrawn: the buttons wait. */
  busy: boolean;
  error: string | null;
  canRelaunch: boolean;
  onRelaunch: () => void;
  /** While the bubble bursts, the buttons keep their place, hidden. */
  bursting: boolean;
  onComplete: () => void;
  onWithdraw: () => void;
  /** In a card of « Maintenant » (US-50): « Fait » and « Retirer » side by side. */
  compact?: boolean;
};

/**
 * What can be done with a mission: done, withdrawn after confirming, or once its time is over,
 * relaunched or closed. In the bubble (the demo), or in the first card of « Maintenant ».
 */
export default function MissionActions({
  expired,
  busy,
  error,
  canRelaunch,
  onRelaunch,
  bursting,
  onComplete,
  onWithdraw,
  compact = false,
}: MissionActionsProps) {
  const [confirming, setConfirming] = useState(false);
  const fullId = useId();
  return (
    <>
      {/* Kept in place while the bubble bursts, so the creature below does not move. */}
      <div
        inert={bursting}
        className={`flex w-full flex-col items-center ${bursting ? "invisible" : ""}`}
      >
        {expired ? (
          <>
            <button
              type="button"
              disabled={busy}
              aria-disabled={!canRelaunch || undefined}
              aria-describedby={canRelaunch ? undefined : fullId}
              onClick={canRelaunch ? onRelaunch : undefined}
              className="mt-1.5 min-h-12 w-full rounded-2xl border-2 border-current text-lg font-extrabold active:scale-[0.98] disabled:opacity-60 aria-disabled:opacity-50 aria-disabled:active:scale-100"
            >
              {busy ? "Un instant…" : "Relancer"}
            </button>
            {!canRelaunch && (
              <p id={fullId} className="text-foreground/70 pt-1 text-sm">
                Assez de missions en cours : attends qu&apos;une se termine pour relancer.
              </p>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={onWithdraw}
              className="text-foreground/70 min-h-11 px-3 text-sm font-bold underline underline-offset-4 disabled:opacity-60"
            >
              Fermer
            </button>
          </>
        ) : confirming ? (
          <div className="flex w-full flex-col items-center gap-2 pt-1">
            <p className="font-bold">Retirer cette mission ? Aucun point ne bouge.</p>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={onWithdraw}
                className="min-h-11 rounded-full border-2 border-current px-4 font-bold disabled:opacity-60"
              >
                {busy ? "Retrait…" : "Oui, retirer"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(false)}
                className="min-h-11 px-4 font-bold underline underline-offset-4 disabled:opacity-60"
              >
                Garder
              </button>
            </div>
          </div>
        ) : compact ? (
          <div className="flex w-full items-center justify-between gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(true)}
              className="text-foreground/70 min-h-11 text-sm font-bold underline underline-offset-4 disabled:opacity-60"
            >
              Retirer la mission
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onComplete}
              aria-label={busy ? undefined : "Fait : mission accomplie"}
              className="bg-foreground text-background min-h-11 rounded-full px-5 font-extrabold active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? "Bravo…" : "✓ Fait"}
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={onComplete}
              className="bg-foreground text-background mt-1.5 min-h-12 w-full rounded-2xl text-lg font-extrabold active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? "Bravo…" : "Mission accomplie"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirming(true)}
              className="text-foreground/70 min-h-11 px-3 text-sm font-bold underline underline-offset-4 disabled:opacity-60"
            >
              Retirer la mission
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger text-sm font-bold">
          {error}
        </p>
      )}
    </>
  );
}
