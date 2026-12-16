"use client";

import BottomSheet from "@/components/ui/BottomSheet";
import type { Gift } from "@/data/pointsRepository";
import GivePointsForm from "./GivePointsForm";

type GivePointsSheetProps = {
  open: boolean;
  /** Points are being saved: the button waits, so a double tap gives them only once. */
  busy: boolean;
  /** Why the last points could not be saved, or null. */
  error: string | null;
  onClose: () => void;
  onGive: (gift: Gift) => void;
};

/** « Donner des points » sheet: how many points and why, starting afresh each time it opens. */
export default function GivePointsSheet({
  open,
  busy,
  error,
  onClose,
  onGive,
}: GivePointsSheetProps) {
  return (
    <BottomSheet open={open} title="Donner des points" busy={busy} onClose={onClose}>
      <GivePointsForm busy={busy} error={error} onGive={onGive} />
    </BottomSheet>
  );
}
