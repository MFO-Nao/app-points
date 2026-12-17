import type { FoodId } from "@/config/game";
import { INK } from "../drawing";

/** Tones of the foods: part of their look, like the ink of the outlines, not game values. */
const CORAL = { body: "#f0997b", dark: "#993c1d" };
const BERRY = { body: "#ed93b1", dark: "#993556" };
const LEAF = { body: "#5dcaa5", dark: "#0f6e56" };

/** What falls from the chin while the creature eats: a crumb of each food. */
export const CRUMB: Record<FoodId, string> = {
  fish: CORAL.body,
  berry: BERRY.body,
  pepper: CORAL.body,
};

/** The fish of the feline, drawn around the origin. */
function Fish() {
  return (
    <g transform="translate(-36 -20)">
      <path
        d="M6,20 C14,6 40,4 52,20 C40,36 14,34 6,20Z"
        fill={CORAL.body}
        stroke={CORAL.dark}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M50,20 L66,8 C64,16 64,24 66,32Z"
        fill={CORAL.body}
        stroke={CORAL.dark}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="17" r="3" fill={INK} />
      <circle cx="17" cy="16" r="1" fill="#fff" />
      <path
        d="M28,12 C32,16 32,24 28,28 M36,13 C40,17 40,23 36,27"
        fill="none"
        stroke={CORAL.dark}
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.6"
      />
    </g>
  );
}

/** The berry of the fawn, drawn around the origin. */
function Berry() {
  return (
    <g transform="translate(-25 -27)">
      <circle cx="25" cy="29" r="16" fill={BERRY.body} stroke={BERRY.dark} strokeWidth="2.4" />
      <path
        d="M25,13 C24,7 28,4 33,4 C32,9 29,12 25,13Z"
        fill={LEAF.body}
        stroke={LEAF.dark}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {[
        [19, 24],
        [29, 22],
        [24, 33],
        [32, 31],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.6" fill={BERRY.dark} />
      ))}
      <ellipse
        cx="18"
        cy="21"
        rx="4"
        ry="2.4"
        fill="#fff"
        opacity="0.5"
        transform="rotate(-35 18 21)"
      />
    </g>
  );
}

/** The mild pepper of the dragon, drawn around the origin. */
function Pepper() {
  return (
    <g transform="translate(-30 -24)">
      <path
        d="M14,16 C26,10 44,14 50,30 C54,42 46,46 40,40 C34,32 24,28 12,26 C6,24 8,18 14,16Z"
        fill={CORAL.body}
        stroke={CORAL.dark}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M14,16 C10,10 12,5 18,3"
        fill="none"
        stroke={LEAF.dark}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <ellipse
        cx="26"
        cy="17"
        rx="6"
        ry="2.2"
        fill="#fff"
        opacity="0.5"
        transform="rotate(10 26 17)"
      />
    </g>
  );
}

const DRAWINGS: Record<FoodId, () => React.JSX.Element> = {
  fish: Fish,
  berry: Berry,
  pepper: Pepper,
};

/** A food, drawn around the origin, about 60 units wide. */
export default function Food({ food }: { food: FoodId }) {
  const Drawing = DRAWINGS[food];
  return (
    <g data-part="food" data-food={food}>
      <Drawing />
    </g>
  );
}
