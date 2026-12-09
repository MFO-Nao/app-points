"use client";

import AccessoryIcon from "@/components/creature/AccessoryIcon";
import { ACCESSORIES, PALETTES, type AccessoryId, type PaletteId } from "@/config/game";
import styles from "./celebration.module.css";
import CelebrationDialog from "./CelebrationDialog";
import { ACCENT } from "./EvolutionCelebration";

type AccessoryCelebrationProps = {
  /** Accessory just unlocked. */
  accessory: AccessoryId;
  color: PaletteId;
  onClose: () => void;
};

/** Full-screen announcement of a new accessory. Any tap closes it. */
export default function AccessoryCelebration({
  accessory,
  color,
  onClose,
}: AccessoryCelebrationProps) {
  const palette = PALETTES.find((candidate) => candidate.id === color);
  const label = ACCESSORIES.find((candidate) => candidate.id === accessory)?.label;
  if (!palette || !label) throw new Error(`Unknown accessory or color: ${accessory}, ${color}`);

  return (
    <CelebrationDialog
      title="Nouvel accessoire !"
      tones={[palette.body, palette.dark, ACCENT]}
      onClose={onClose}
    >
      <div className={`${styles.grow} w-full max-w-60`}>
        <AccessoryIcon id={accessory} decorative className="w-full" />
      </div>
      <p
        data-testid="celebration-accessory"
        className={`${styles.reveal} text-4xl font-extrabold`}
        style={{ color: palette.dark, animationDelay: "0.4s" }}
      >
        {label}
      </p>
    </CelebrationDialog>
  );
}
