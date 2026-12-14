"use client";

import { useRef, useState, type FormEvent } from "react";
import { INPUT, PRIMARY } from "@/components/ui/formStyles";
import { DEFAULT_POINTS_PER_GIFT, MAX_POINTS_PER_GIFT } from "@/config/game";
import type { Gift } from "@/data/pointsRepository";
import { isReason, normalizeReason, REASON_MAX_LENGTH } from "@/domain/gift";
import PointsSlider from "./PointsSlider";

type GivePointsFormProps = {
  busy: boolean;
  /** Why the last points could not be saved, or null. The points and the reason stay, to try again. */
  error: string | null;
  onGive: (gift: Gift) => void;
};

const COMPACT = "group-data-compact:min-h-11";

/**
 * How many points, why, and « Donner ». Says what is wrong under the reason. When the keyboard
 * leaves too little room (see useAboveKeyboard), everything takes less height.
 */
export default function GivePointsForm({ busy, error, onGive }: GivePointsFormProps) {
  const [points, setPoints] = useState<number>(DEFAULT_POINTS_PER_GIFT);
  const [reason, setReason] = useState("");
  // Nothing is said before the first attempt; then the message follows what is typed.
  const [tried, setTried] = useState(false);
  const reasonField = useRef<HTMLInputElement>(null);

  const reasonError = tried && !isReason(reason);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setTried(true);
    if (!isReason(reason)) return reasonField.current?.focus();
    onGive({ points, reason: normalizeReason(reason) });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 group-data-compact:gap-2">
      <PointsSlider
        points={points}
        max={MAX_POINTS_PER_GIFT}
        disabled={busy}
        onChange={setPoints}
      />
      <div className="flex flex-col gap-2 group-data-compact:grid group-data-compact:grid-cols-[auto_1fr] group-data-compact:items-center group-data-compact:gap-x-3 group-data-compact:gap-y-1">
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
          <p
            id="gift-reason-error"
            role="alert"
            className="text-danger text-sm font-bold group-data-compact:col-span-2 group-data-compact:text-xs"
          >
            Écris le motif, en {REASON_MAX_LENGTH} caractères au plus.
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger text-center font-bold group-data-compact:text-sm">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${PRIMARY} ${COMPACT}`}>
        {busy ? "Envoi…" : "Donner"}
      </button>
    </form>
  );
}
