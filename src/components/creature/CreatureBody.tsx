import type { Palette } from "@/config/game";
import styles from "./creature.module.css";

/** Creature colors that do not depend on the palette. */
const INK = "#2c2c2a";
const CHEEK = "#e5636b";
const SHINE = "#ffffff";

type CreatureBodyProps = {
  palette: Palette;
  /** Body parts gained while growing up: small adds ears and arms, big a tail and spots, adult wings. */
  hasEarsAndArms: boolean;
  hasTailAndSpots: boolean;
  hasWings: boolean;
};

/** Hatched creature, drawn with its feet at the origin. Parts are painted back to front. */
export default function CreatureBody({
  palette,
  hasEarsAndArms,
  hasTailAndSpots,
  hasWings,
}: CreatureBodyProps) {
  const { body, dark, light } = palette;
  return (
    <g data-part="creature">
      {hasWings && (
        <g data-part="wings">
          <ellipse
            cx="-58"
            cy="-82"
            rx="24"
            ry="14"
            transform="rotate(-30 -58 -82)"
            fill={light}
            stroke={dark}
            strokeWidth="2"
          />
          <ellipse
            cx="58"
            cy="-82"
            rx="24"
            ry="14"
            transform="rotate(30 58 -82)"
            fill={light}
            stroke={dark}
            strokeWidth="2"
          />
        </g>
      )}
      {hasTailAndSpots && (
        <path
          data-part="tail"
          d="M50,-28 C82,-28 88,-62 70,-64 C60,-65 60,-52 70,-52"
          stroke={body}
          strokeWidth="10"
          strokeLinecap="round"
          fill="none"
        />
      )}
      {hasEarsAndArms && (
        <g data-part="ears">
          <ellipse
            cx="-40"
            cy="-104"
            rx="12"
            ry="17"
            transform="rotate(-25 -40 -104)"
            fill={body}
          />
          <ellipse
            cx="-40"
            cy="-102"
            rx="6"
            ry="10"
            transform="rotate(-25 -40 -102)"
            fill={light}
          />
          <ellipse cx="40" cy="-104" rx="12" ry="17" transform="rotate(25 40 -104)" fill={body} />
          <ellipse cx="40" cy="-102" rx="6" ry="10" transform="rotate(25 40 -102)" fill={light} />
        </g>
      )}
      <g data-part="feet">
        <ellipse cx="-24" cy="-5" rx="14" ry="8" fill={dark} />
        <ellipse cx="24" cy="-5" rx="14" ry="8" fill={dark} />
      </g>
      <ellipse data-part="body" cx="0" cy="-60" rx="60" ry="56" fill={body} />
      <ellipse data-part="belly" cx="0" cy="-42" rx="36" ry="30" fill={light} />
      {hasEarsAndArms && (
        <g data-part="arms">
          <ellipse cx="-58" cy="-48" rx="9" ry="14" transform="rotate(20 -58 -48)" fill={body} />
          <ellipse cx="58" cy="-48" rx="9" ry="14" transform="rotate(-20 58 -48)" fill={body} />
        </g>
      )}
      {hasTailAndSpots && (
        <g data-part="spots" fill={dark} opacity="0.3">
          <circle cx="-30" cy="-98" r="5" />
          <circle cx="32" cy="-94" r="4" />
          <circle cx="-44" cy="-80" r="3" />
        </g>
      )}
      <path
        data-part="tuft"
        d="M0,-114 C-4,-132 12,-140 18,-133 C9,-131 5,-124 0,-114Z"
        fill={dark}
      />
      <g data-part="eyes">
        {/* Only the pupils blink: the shines stay put, as in the V0 prototype. */}
        <g data-part="pupils" className={styles.pupils}>
          <circle cx="-20" cy="-74" r="9" fill={INK} />
          <circle cx="20" cy="-74" r="9" fill={INK} />
        </g>
        <g data-part="eye-shine" fill={SHINE}>
          <circle cx="-17" cy="-77" r="3" />
          <circle cx="23" cy="-77" r="3" />
        </g>
      </g>
      <g data-part="cheeks" fill={CHEEK} opacity="0.55">
        <ellipse cx="-36" cy="-58" rx="8" ry="5" />
        <ellipse cx="36" cy="-58" rx="8" ry="5" />
      </g>
      <path
        data-part="mouth"
        d="M-8,-60 Q0,-52 8,-60"
        stroke={INK}
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}
