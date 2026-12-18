"use client";

import BottomSheet from "@/components/ui/BottomSheet";
import type { AccessoryId } from "@/config/game";
import Wardrobe from "./Wardrobe";

type WardrobeSheetProps = {
  open: boolean;
  childName: string;
  total: number;
  worn: readonly AccessoryId[];
  onToggle: (id: AccessoryId) => void;
  error: string | null;
  onClose: () => void;
};

/**
 * The wardrobe, opened from « ＋ » when the child wants to dress up (US-48): it no longer takes room
 * on the screen. The creature stays in sight above the sheet, and is dressed as the tiles are touched.
 */
export default function WardrobeSheet({ open, onClose, ...wardrobe }: WardrobeSheetProps) {
  return (
    <BottomSheet open={open} title="Garde-robe" busy={false} onClose={onClose}>
      <Wardrobe {...wardrobe} />
    </BottomSheet>
  );
}
