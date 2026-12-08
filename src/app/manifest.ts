import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME, theme } from "@/config/theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: APP_DESCRIPTION,
    lang: "fr",
    start_url: "/",
    scope: "/",
    // Opens without Safari's address and tool bars once added to the home screen.
    display: "standalone",
    orientation: "portrait",
    background_color: theme.background,
    theme_color: theme.background,
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png", purpose: "any" },
    ],
  };
}
