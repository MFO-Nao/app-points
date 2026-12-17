import styles from "./care-points.module.css";

/**
 * The points of a care (US-43), rising over the creature: « +1 ». Hidden from VoiceOver, which
 * reads them in the care's message.
 */
export default function CarePoints({ points }: { points: number }) {
  return (
    <span
      data-testid="care-points"
      aria-hidden="true"
      className={`${styles.rise} text-foreground pointer-events-none absolute top-0 left-1/2 text-3xl font-extrabold`}
    >
      +{points}
    </span>
  );
}
