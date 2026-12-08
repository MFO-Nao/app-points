import { ImageResponse } from "next/og";
import EggIcon from "@/components/brand/EggIcon";

// Tab icon plus the PWA manifest icons (served at /icon/<id>).
const ICONS = [
  { id: "32", size: 32, eggScale: 0.9 },
  { id: "192", size: 192, eggScale: 0.78 },
  { id: "512", size: 512, eggScale: 0.78 },
  // Maskable: Android may crop to a circle, so keep the egg inside the 80% safe zone.
  { id: "maskable-512", size: 512, eggScale: 0.6 },
] as const;

export function generateImageMetadata() {
  return ICONS.map(({ id, size }) => ({
    id,
    contentType: "image/png",
    size: { width: size, height: size },
  }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  const iconId = String(await id);
  const icon = ICONS.find((candidate) => candidate.id === iconId) ?? ICONS[1];
  return new ImageResponse(<EggIcon size={icon.size} eggScale={icon.eggScale} />, {
    width: icon.size,
    height: icon.size,
  });
}
