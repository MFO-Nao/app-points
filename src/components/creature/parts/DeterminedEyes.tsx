import styles from "../creature.module.css";
import { INK, WHITE } from "../drawing";

type DeterminedEyesProps = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Color of the eyelids: the body's, so they look like part of the face. */
  lidColor: string;
};

/**
 * Eyes of the big stage: still round, under flat eyelids that slope down towards the nose for a
 * determined but friendly look. The pupils blink under the eyelids.
 */
export default function DeterminedEyes({ x, y, rx, ry, lidColor }: DeterminedEyesProps) {
  const top = y - ry;
  return (
    <g data-part="eyes">
      <g data-part="pupils" className={styles.pupils} fill={INK}>
        <ellipse cx={-x} cy={y} rx={rx} ry={ry} />
        <ellipse cx={x} cy={y} rx={rx} ry={ry} />
      </g>
      <g data-part="eye-shine" fill={WHITE}>
        {[-x, x].map((cx) => (
          <g key={cx}>
            <circle cx={cx + rx * 0.3} cy={y - ry * 0.15} r={rx * 0.4} />
            <circle cx={cx - rx * 0.4} cy={y + ry * 0.5} r={rx * 0.18} />
          </g>
        ))}
      </g>
      <g data-part="eyelids">
        {[-1, 1].map((side) => {
          const inner = side * (x - rx - 2);
          const outer = side * (x + rx + 2);
          return (
            <g key={side}>
              <path
                d={`M${inner},${top - 4} L${outer},${top - 4} L${outer},${top + 1} L${inner},${top + 4}Z`}
                fill={lidColor}
              />
              <path
                d={`M${inner},${top + 4} L${outer},${top + 1}`}
                stroke={INK}
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </g>
    </g>
  );
}
