import type { Palette } from "@/config/game";
import { theme } from "@/config/theme";
import type { GiftState } from "@/domain/giftGauge";
import styles from "./gift.module.css";

type GaugeGiftProps = {
  state: GiftState;
  /** The creature's colors: the parcel is wrapped in them. */
  palette: Pick<Palette, "body" | "dark" | "light">;
  /** Width and height, in pixels. */
  size: number;
};

/**
 * A gift on the gauge (US-42): a wrapped parcel for an accessory still to earn, the next one
 * wiggling, or an opened parcel with a little star once earned. It never shows the accessory:
 * what is still locked is a surprise. Decorative: the gauge's text says how far the next gift is.
 */
export default function GaugeGift({ state, palette, size }: GaugeGiftProps) {
  const { body, dark, light } = palette;
  return (
    <svg
      viewBox="0 0 30 30"
      width={size}
      height={size}
      aria-hidden="true"
      data-testid="gift"
      data-state={state}
      className={state === "next" ? styles.next : undefined}
    >
      {state === "earned" ? (
        <>
          <rect
            x="6"
            y="14"
            width="18"
            height="12"
            rx="3"
            fill={light}
            stroke={dark}
            strokeWidth="2"
          />
          <rect x="13.5" y="14" width="3" height="12" fill={body} />
          <rect
            x="4"
            y="8"
            width="22"
            height="6"
            rx="2.5"
            fill={light}
            stroke={dark}
            strokeWidth="2"
            transform="rotate(-24 7 11)"
          />
          <path
            d="M19 3l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z"
            fill={theme.star}
          />
        </>
      ) : (
        <>
          <rect
            x="5"
            y="12"
            width="20"
            height="14"
            rx="3"
            fill={body}
            stroke={dark}
            strokeWidth="2"
          />
          <rect
            x="3.5"
            y="9"
            width="23"
            height="6"
            rx="2.5"
            fill={body}
            stroke={dark}
            strokeWidth="2"
          />
          <rect x="13.5" y="9" width="3" height="17" fill={theme.surface} />
          <path
            d="M15 9C11 3 6 5 9 8.6Z M15 9C19 3 24 5 21 8.6Z"
            fill={theme.surface}
            stroke={dark}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
