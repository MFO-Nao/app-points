import CreatureScreen from "@/features/creature-screen/CreatureScreen";

// The layout's gates (session, family) render in the browser only, so this page is not in
// the static shell: opt out of instant-navigation validation (Next.js 16, cacheComponents).
export const instant = false;

export default function Home() {
  return <CreatureScreen />;
}
