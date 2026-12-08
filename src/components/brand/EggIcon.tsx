import { theme } from "@/config/theme";

type EggIconProps = {
  /** Width and height of the square image, in pixels. */
  size: number;
  /** Share of the square taken by the egg. Lower it for maskable icons (safe zone). */
  eggScale?: number;
};

// Spotted egg on a cream background, rendered by next/og (ImageResponse) to
// produce the PWA, Apple touch and tab icons. Only flat colours, no gradient.
export default function EggIcon({ size, eggScale = 0.78 }: EggIconProps) {
  const eggSize = Math.round(size * eggScale);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: theme.background,
      }}
    >
      <svg width={eggSize} height={eggSize} viewBox="0 0 100 100">
        <path
          d="M50 6 C29 6 15 40 15 61 C15 82 31 95 50 95 C69 95 85 82 85 61 C85 40 71 6 50 6 Z"
          fill={theme.icon.egg}
        />
        <ellipse cx="36" cy="34" rx="7" ry="11" fill={theme.icon.eggShine} />
        <circle cx="62" cy="46" r="7" fill={theme.icon.eggSpot} />
        <circle cx="40" cy="70" r="5" fill={theme.icon.eggSpot} />
        <circle cx="66" cy="74" r="4" fill={theme.icon.eggSpot} />
      </svg>
    </div>
  );
}
