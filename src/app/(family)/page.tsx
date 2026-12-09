import ChildrenScreen from "@/features/children/ChildrenScreen";

// The layout's gates (session, family) render in the browser only, so this page is not in
// the static shell: opt out of instant-navigation validation (Next.js 16, cacheComponents).
export const instant = false;

export default function Home() {
  return <ChildrenScreen />;
}
