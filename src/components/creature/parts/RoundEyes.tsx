import styles from "../creature.module.css";
import { INK, WHITE } from "../drawing";

type RoundEyesProps = {
  /** Distance of each eye from the middle, height of the eyes and their radii. */
  x: number;
  y: number;
  rx: number;
  ry: number;
};

/** Big round eyes of the young stages: the pupils blink, the two shines on each eye stay put. */
export default function RoundEyes({ x, y, rx, ry }: RoundEyesProps) {
  return (
    <g data-part="eyes">
      <g data-part="pupils" className={styles.pupils} fill={INK}>
        <ellipse cx={-x} cy={y} rx={rx} ry={ry} />
        <ellipse cx={x} cy={y} rx={rx} ry={ry} />
      </g>
      <g data-part="eye-shine" fill={WHITE}>
        {[-x, x].map((cx) => (
          <g key={cx}>
            <circle cx={cx + rx * 0.35} cy={y - ry * 0.4} r={rx * 0.42} />
            <circle cx={cx - rx * 0.4} cy={y + ry * 0.45} r={rx * 0.18} />
          </g>
        ))}
      </g>
    </g>
  );
}
