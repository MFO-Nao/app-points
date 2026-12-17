import type { CSSProperties } from "react";
import { pointsText } from "@/components/ui/pointsText";
import styles from "./points-slider.module.css";

type PointsSliderProps = {
  /** The field's id and label: « Nombre de points » by default. */
  id?: string;
  label?: string;
  points: number;
  max: number;
  disabled: boolean;
  onChange: (points: number) => void;
};

const STEP =
  "flex size-11 shrink-0 touch-manipulation select-none items-center justify-center rounded-full bg-surface text-2xl font-extrabold active:scale-95 disabled:opacity-40 aria-disabled:opacity-40";

/**
 * How many points to give: a slider to get there fast, from 1 to `max`, and a button on each side to
 * stop on the exact number, since one point is narrower than a finger. At each end its button is only
 * announced as disabled: really disabled, it would lose the focus, and VoiceOver its place.
 */
export default function PointsSlider({
  id = "gift-points",
  label = "Nombre de points",
  points,
  max,
  disabled,
  onChange,
}: PointsSliderProps) {
  const ratio = max > 1 ? (points - 1) / (max - 1) : 1;

  return (
    <div className="flex flex-col gap-2 group-data-compact:gap-1">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="font-bold">
          {label}
        </label>
        {/* The slider itself tells VoiceOver its value. */}
        <span
          aria-hidden="true"
          data-testid={id}
          className="text-3xl font-extrabold tabular-nums group-data-compact:text-xl"
        >
          {pointsText(points)}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Un point de moins"
          disabled={disabled}
          aria-disabled={points <= 1}
          onClick={() => onChange(Math.max(1, points - 1))}
          className={STEP}
        >
          −
        </button>
        <div className={styles.axis}>
          <div className={styles.fill} style={{ "--ratio": ratio } as CSSProperties} />
          <input
            id={id}
            type="range"
            min={1}
            max={max}
            step={1}
            disabled={disabled}
            value={points}
            onChange={(event) => onChange(event.target.valueAsNumber)}
            aria-valuetext={pointsText(points)}
            className={styles.slider}
          />
        </div>
        <button
          type="button"
          aria-label="Un point de plus"
          disabled={disabled}
          aria-disabled={points >= max}
          onClick={() => onChange(Math.min(max, points + 1))}
          className={STEP}
        >
          +
        </button>
      </div>
    </div>
  );
}
