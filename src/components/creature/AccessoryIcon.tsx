import { ACCESSORIES, type AccessoryId } from "@/config/game";
import { ACCESSORY_DRAWINGS } from "./accessoryDrawings";

type AccessoryIconProps = {
  id: AccessoryId;
  className?: string;
  /** Hides the drawing from screen readers when its name is written next to it. */
  decorative?: boolean;
};

/** An accessory on its own, as shown in its celebration and in the creature's list. */
export default function AccessoryIcon({ id, className, decorative = false }: AccessoryIconProps) {
  const label = ACCESSORIES.find((accessory) => accessory.id === id)?.label;
  return (
    <svg
      viewBox="-50 -50 100 100"
      className={className}
      data-accessory={id}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    >
      {ACCESSORY_DRAWINGS[id]}
    </svg>
  );
}
