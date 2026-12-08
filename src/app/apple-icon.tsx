import { ImageResponse } from "next/og";
import EggIcon from "@/components/brand/EggIcon";

// Home screen icon on iPhone. iOS rounds the corners itself.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<EggIcon size={size.width} />, size);
}
