type ProgressGaugeProps = {
  /** How full the gauge is, from 0 to 1. */
  ratio: number;
  /** Fill color. */
  color: string;
  /** Accessible name, for example « Progression vers Bébé ». */
  label: string;
  /** Spoken value, for example « encore 10 points ». */
  valueText: string;
  /** Track color classes, for a gauge drawn on a white card. */
  trackClassName?: string;
};

/** Horizontal gauge that fills smoothly. Animates transform only, to stay smooth on iPhone. */
export default function ProgressGauge({
  ratio,
  color,
  label,
  valueText,
  trackClassName = "bg-surface",
}: ProgressGaugeProps) {
  const clamped = Math.min(1, Math.max(0, ratio));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      aria-valuetext={valueText}
      className={`h-4 w-full overflow-hidden rounded-full ${trackClassName}`}
    >
      <div
        className="h-full w-full origin-left transition-transform duration-700 ease-out motion-reduce:transition-none"
        style={{ transform: `scaleX(${clamped})`, backgroundColor: color }}
      />
    </div>
  );
}
