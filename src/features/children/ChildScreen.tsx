"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PRIMARY, SECONDARY } from "@/components/ui/formStyles";
import CreatureScreen from "@/features/creature-screen/CreatureScreen";
import HistoryScreen from "@/features/history/HistoryScreen";
import { useChildren } from "./ChildrenContext";
import { DATA_MESSAGES } from "@/features/messages/dataMessages";

const SCREEN =
  "mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 text-center";

/** A screen of the child named in the address: their creature (/enfants/<id>) or history. */
export default function ChildScreen({ view }: { view: "creature" | "history" }) {
  const { childId } = useParams<{ childId: string }>();
  const { state, reload } = useChildren();

  if (state.status === "loading") return <main className="flex-1" aria-busy="true" />;
  if (state.status === "failed") {
    return (
      <main className={SCREEN}>
        <p role="alert" className="text-danger text-lg font-bold">
          {DATA_MESSAGES[state.reason]}
        </p>
        <button type="button" onClick={reload} className={PRIMARY}>
          Réessayer
        </button>
      </main>
    );
  }
  const child = state.children.find((c) => c.id === childId);
  if (!child) {
    return (
      <main className={SCREEN}>
        <p role="alert" className="text-lg font-bold">
          Cet enfant n&apos;est pas dans ta famille.
        </p>
        <Link href="/" className={SECONDARY}>
          Retour aux enfants
        </Link>
      </main>
    );
  }
  return view === "history" ? <HistoryScreen child={child} /> : <CreatureScreen child={child} />;
}
