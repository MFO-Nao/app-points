import { theme } from "@/config/theme";
import styles from "./night.module.css";

const STAR = theme.night.star;
/** Where the stars twinkle, in a 100 × 60 sky, and when. */
const STARS = [
  { x: 8, y: 10, delay: 0 },
  { x: 22, y: 24, delay: 1.2 },
  { x: 36, y: 6, delay: 0.6 },
  { x: 58, y: 14, delay: 1.8 },
  { x: 70, y: 30, delay: 0.3 },
  { x: 14, y: 42, delay: 1.5 },
  { x: 90, y: 40, delay: 0.9 },
  { x: 48, y: 34, delay: 2.1 },
];

/** The night over the creature's screen (US-41): a moon, and stars twinkling softly. */
export default function NightSky() {
  return (
    <svg
      data-testid="night-sky"
      viewBox="0 0 100 60"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-12 -z-10 w-full"
    >
      {STARS.map(({ x, y, delay }) => (
        <text
          key={`${x}-${y}`}
          x={x}
          y={y}
          fontSize="3"
          fill={STAR}
          className={styles.star}
          style={{ animationDelay: `${delay}s` }}
        >
          ✦
        </text>
      ))}
      <path
        data-part="moon"
        d="M86,6 C81,7 78,11 78,15.5 C78,20 82,24 86.5,24 C89,24 91,23 92.5,21.5 C87.5,21.5 84,17.5 84,13 C84,10 85,7.5 86,6Z"
        fill={STAR}
      />
    </svg>
  );
}
