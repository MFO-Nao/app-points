import type { Palette } from "@/config/game";
import type { GaugeGift as Gift } from "@/domain/giftGauge";
import GaugeGift from "./GaugeGift";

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
  /** Gifts laid on the gauge at their place (US-42), wrapped in the creature's colors. */
  gifts?: readonly Gift[];
  palette?: Pick<Palette, "body" | "dark" | "light">;
  /** Width of a gift, in pixels. */
  giftSize?: number;
};

/** Horizontal gauge that fills smoothly. Animates transform only, to stay smooth on iPhone. */
export default function ProgressGauge({
  ratio,
  color,
  label,
  valueText,
  trackClassName = "bg-surface",
  gifts = [],
  palette,
  giftSize = 30,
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
      className="relative h-4 w-full"
    >
      <div className={`h-full w-full overflow-hidden rounded-full ${trackClassName}`}>
        <div
          className="h-full w-full origin-left transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `scaleX(${clamped})`, backgroundColor: color }}
        />
      </div>
      {palette &&
        gifts.map(({ threshold, at, state }) => (
          <span
            key={threshold}
            className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2"
            // Kept inside the gauge: a gift at its very end does not overflow it.
            style={{ left: `calc(${at} * (100% - ${giftSize}px) + ${giftSize / 2}px)` }}
          >
            <GaugeGift state={state} palette={palette} size={giftSize} />
          </span>
        ))}
    </div>
  );
}
