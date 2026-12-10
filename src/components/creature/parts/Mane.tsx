import type { Palette } from "@/config/game";
import { spikesPath, type Spikes } from "../drawing";
import ShadedShape from "./ShadedShape";

type ManeProps = { palette: Palette; spikes: Spikes; part?: string };

/** Spiky mane in the palette's dark tone, always drawn behind the head or the body. */
export default function Mane({ palette, spikes, part = "mane" }: ManeProps) {
  return (
    <ShadedShape
      part={part}
      d={spikesPath(spikes)}
      fill={palette.dark}
      palette={palette}
      shade={false}
      outlineWidth={2.5}
    />
  );
}
