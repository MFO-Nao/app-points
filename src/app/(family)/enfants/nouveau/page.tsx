import type { Metadata } from "next";
import { APP_NAME } from "@/config/theme";
import NewChildForm from "@/features/children/NewChildForm";

export const metadata: Metadata = { title: `Nouvel œuf · ${APP_NAME}` };

// The layout's gates (session, family) render in the browser only, so this page is not in
// the static shell: opt out of instant-navigation validation (Next.js 16, cacheComponents).
export const instant = false;

export default function NewChildPage() {
  return <NewChildForm />;
}
