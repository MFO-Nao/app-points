import type { Metadata } from "next";
import { APP_NAME } from "@/config/theme";
import SettingsScreen from "@/features/settings/SettingsScreen";

export const metadata: Metadata = { title: `Réglages · ${APP_NAME}` };

export default function SettingsPage() {
  return <SettingsScreen />;
}
