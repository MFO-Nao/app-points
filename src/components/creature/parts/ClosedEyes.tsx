import { INK, round, SIDES } from "../drawing";

type ClosedEyesProps = {
  /** Middle of the face, height of the eyes, distance of each eye from the middle and half width. */
  cx?: number;
  y: number;
  gap: number;
  rx: number;
  /** One lash at the outer corner, two once the creature is older. */
  lashes: 1 | 2;
};

/** Eyes shut in sleep (US-41): a soft downward curve, and its lashes at the outer corner. */
export default function ClosedEyes({ cx = 0, y, gap, rx, lashes }: ClosedEyesProps) {
  return (
    <g data-part="closed-eyes" fill="none" stroke={INK} strokeLinecap="round">
      {SIDES.map((side) => {
        const x = round(cx + gap * side);
        const outer = x + side * rx * 0.92;
        return (
          <g key={side}>
            <path
              d={`M${round(x - rx)},${y} Q${x},${round(y + rx * 0.9)} ${round(x + rx)},${y}`}
              strokeWidth="3.2"
            />
            <path
              d={`M${round(outer)},${round(y + 1)} l${round(side * 3.6)},2.4`}
              strokeWidth="2"
            />
            {lashes > 1 && (
              <path
                d={`M${round(outer - side * 2.4)},${round(y + 3.6)} l${round(side * 2.6)},3`}
                strokeWidth="2"
              />
            )}
          </g>
        );
      })}
    </g>
  );
}
