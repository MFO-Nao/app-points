import type { Palette } from "@/config/game";

type EggProps = {
  palette: Palette;
};

/** Spotted egg, drawn with its base at the origin. */
export default function Egg({ palette }: EggProps) {
  return (
    <g data-part="egg">
      <ellipse
        cx="0"
        cy="-58"
        rx="46"
        ry="58"
        fill={palette.light}
        stroke={palette.body}
        strokeWidth="3"
      />
      <ellipse cx="-16" cy="-80" rx="9" ry="7" fill={palette.body} />
      <ellipse cx="18" cy="-50" rx="11" ry="8" fill={palette.body} />
      <ellipse cx="-10" cy="-28" rx="7" ry="5" fill={palette.body} />
    </g>
  );
}
