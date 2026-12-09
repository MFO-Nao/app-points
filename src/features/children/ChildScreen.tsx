"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PRIMARY, SECONDARY } from "@/components/ui/formStyles";
import CreatureScreen from "@/features/creature-screen/CreatureScreen";
import { useChildren } from "./ChildrenContext";
import { CHILDREN_MESSAGES } from "./childrenMessages";

const SCREEN =
  "mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 text-center";

/** The creature of the child named in the address (/enfants/<id>). */
export default function ChildScreen() {
  const { childId } = useParams<{ childId: string }>();
  const { state, reload } = useChildren();

  if (state.status === "loading") return <main className="flex-1" aria-busy="true" />;
  if (state.status === "failed") {
    return (
      <main className={SCREEN}>
        <p role="alert" className="text-danger text-lg font-bold">
          {CHILDREN_MESSAGES[state.reason]}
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
  return <CreatureScreen child={child} />;
}
