import { useId } from "react";
import styles from "../creature.module.css";
import { INK, WHITE } from "../drawing";

const SIDES = [-1, 1] as const;

/** Almond eyes of the adult, with irises and eyebrows. The whole eye blinks, the brows stay. */
export default function AlmondEyes() {
  const clipId = useId();
  return (
    <g data-part="eyes">
      <g data-part="pupils" className={styles.pupils}>
        {SIDES.map((x) => {
          const eye = `M${7 * x},-150 C${10 * x},-162 ${28 * x},-166 ${35 * x},-157 C${33 * x},-144 ${14 * x},-140 ${7 * x},-150Z`;
          const id = `${clipId}${x}`;
          return (
            <g key={x}>
              <clipPath id={id}>
                <path d={eye} />
              </clipPath>
              <path d={eye} fill={WHITE} />
              <g clipPath={`url(#${id})`}>
                <circle cx={22 * x} cy={-153} r={8} fill={INK} />
                <circle cx={22 * x + 3} cy={-156} r={3} fill={WHITE} />
              </g>
              <path d={eye} fill="none" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
            </g>
          );
        })}
      </g>
      <g data-part="brows" stroke={INK} strokeWidth="4.5" fill="none" strokeLinecap="round">
        {SIDES.map((x) => (
          <path key={x} d={`M${8 * x},-168 Q${20 * x},-174 ${32 * x},-171`} />
        ))}
      </g>
    </g>
  );
}
