import ChildScreen from "@/features/children/ChildScreen";

// The layout's gates (session, family) render in the browser only, so this page is not in
// the static shell: opt out of instant-navigation validation (Next.js 16, cacheComponents).
export const instant = false;

/** The child is read from the address in the browser, once the family's children are loaded. */
export default function ChildPage() {
  return <ChildScreen view="creature" />;
}
