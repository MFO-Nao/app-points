import type { Metadata } from "next";
import { APP_NAME } from "@/config/theme";
import ResetScreen from "@/features/account/ResetScreen";

export const metadata: Metadata = { title: `Remettre à zéro · ${APP_NAME}` };

// The layout's gates (session, family) render in the browser only, so this page is not in
// the static shell: opt out of instant-navigation validation (Next.js 16, cacheComponents).
export const instant = false;

export default function ResetPage() {
  return <ResetScreen />;
}
