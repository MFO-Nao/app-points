import type { Metadata } from "next";
import { APP_NAME } from "@/config/theme";
import ChildScreen from "@/features/children/ChildScreen";

// The layout's gates (session, family) render in the browser only, so this page is not in
// the static shell: opt out of instant-navigation validation (Next.js 16, cacheComponents).
export const instant = false;

export const metadata: Metadata = { title: `Historique · ${APP_NAME}` };

/** A child's points, newest first, with undo for a point just given by mistake. */
export default function HistoryPage() {
  return <ChildScreen view="history" />;
}
