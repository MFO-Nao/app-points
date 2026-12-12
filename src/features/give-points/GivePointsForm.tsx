"use client";

import { useRef, useState, type FormEvent } from "react";
import { INPUT, PRIMARY } from "@/components/ui/formStyles";
import { MAX_POINTS_PER_GIFT } from "@/config/game";
import type { Gift } from "@/data/pointsRepository";
import { isReason, normalizeReason, parseGiftPoints, REASON_MAX_LENGTH } from "@/domain/gift";

type GivePointsFormProps = {
  busy: boolean;
  /** Why the last points could not be saved, or null. What was typed stays, to try again. */
  error: string | null;
  onGive: (gift: Gift) => void;
};

const FIELD = "flex flex-col gap-2 group-data-compact:gap-1";
const COMPACT = "group-data-compact:min-h-11";
const FIELD_ERROR = "text-danger text-sm font-bold group-data-compact:text-xs";

/**
 * How many points, why, and « Donner ». Says what is wrong under each field. When the keyboard
 * leaves too little room (see useAboveKeyboard), the fields go side by side.
 */
export default function GivePointsForm({ busy, error, onGive }: GivePointsFormProps) {
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  // Nothing is said before the first attempt; then the messages follow what is typed.
  const [tried, setTried] = useState(false);
  const pointsField = useRef<HTMLInputElement>(null);
  const reasonField = useRef<HTMLInputElement>(null);

  const given = parseGiftPoints(points, MAX_POINTS_PER_GIFT);
  const pointsError = tried && given === null;
  const reasonError = tried && !isReason(reason);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    if (given === null) return pointsField.current?.focus();
    if (!isReason(reason)) return reasonField.current?.focus();
    onGive({ points: given, reason: normalizeReason(reason) });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 group-data-compact:gap-2">
      <div className="flex flex-col gap-4 group-data-compact:flex-row group-data-compact:gap-2">
        <div className={`${FIELD} group-data-compact:w-36 group-data-compact:shrink-0`}>
          <label htmlFor="gift-points" className="font-bold">
            Nombre de points
          </label>
          <input
            ref={pointsField}
            id="gift-points"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={`De 1 à ${MAX_POINTS_PER_GIFT}`}
            readOnly={busy}
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            aria-invalid={pointsError}
            aria-describedby={pointsError ? "gift-points-error" : undefined}
            className={`${INPUT} ${COMPACT}`}
          />
          {pointsError && (
            <p id="gift-points-error" role="alert" className={FIELD_ERROR}>
              Écris un nombre entier, de 1 à {MAX_POINTS_PER_GIFT}.
            </p>
          )}
        </div>
        <div className={`${FIELD} min-w-0 group-data-compact:flex-1`}>
          <label htmlFor="gift-reason" className="font-bold">
            Motif
          </label>
          <input
            ref={reasonField}
            id="gift-reason"
            type="text"
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="done"
            placeholder="Par exemple : a mis la table"
            readOnly={busy}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            aria-invalid={reasonError}
            aria-describedby={reasonError ? "gift-reason-error" : undefined}
            className={`${INPUT} ${COMPACT}`}
          />
          {reasonError && (
            <p id="gift-reason-error" role="alert" className={FIELD_ERROR}>
              Écris le motif, en {REASON_MAX_LENGTH} caractères au plus.
            </p>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-danger text-center font-bold">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${PRIMARY} ${COMPACT}`}>
        {busy ? "Envoi…" : "Donner"}
      </button>
    </form>
  );
}
