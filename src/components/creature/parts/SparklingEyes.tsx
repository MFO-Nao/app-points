import type { Palette } from "@/config/game";
import styles from "../creature.module.css";
import { INK, round, SIDES, WHITE } from "../drawing";

type SparklingEyesProps = {
  palette: Palette;
  /** Middle of the face, height of the eyes, distance of each eye from the middle and radii. */
  cx?: number;
  y: number;
  gap: number;
  rx: number;
  ry: number;
  /** Length of the lash at the outer corner, once the creature is older. 0 for none. */
  lash?: number;
};

/** Friendly eyes with an iris in the creature's color and two shines. The whole eye blinks. */
export default function SparklingEyes({
  palette,
  cx = 0,
  y,
  gap,
  rx,
  ry,
  lash = 0,
}: SparklingEyesProps) {
  return (
    <g data-part="eyes">
      <g data-part="pupils" className={styles.pupils}>
        {SIDES.map((side) => {
          const x = round(cx + gap * side);
          return (
            <g key={side}>
              <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={INK} />
              <ellipse
                cx={x}
                cy={round(y + ry * 0.42)}
                rx={round(rx * 0.68)}
                ry={round(ry * 0.42)}
                fill={palette.body}
                opacity="0.75"
              />
              <circle
                cx={round(x - rx * 0.25)}
                cy={round(y - ry * 0.4)}
                r={round(rx * 0.42)}
                fill={WHITE}
              />
              <circle
                cx={round(x + rx * 0.4)}
                cy={round(y + ry * 0.35)}
                r={round(rx * 0.2)}
                fill={WHITE}
              />
            </g>
          );
        })}
      </g>
      {lash > 0 && (
        <g
          data-part="lashes"
          fill="none"
          stroke={INK}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {SIDES.map((side) => {
            const at = (dx: number, dy: number) =>
              `${round(cx + (gap + dx) * side)},${round(y - ry * dy)}`;
            return (
              <path
                key={side}
                d={`M${at(rx * 0.55, 0.82)} Q${at(rx * 0.95, 0.6)} ${at(rx + lash, 0.72)}`}
              />
            );
          })}
        </g>
      )}
    </g>
  );
}
