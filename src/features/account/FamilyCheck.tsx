"use client";

import type { ReactNode } from "react";
import { PRIMARY } from "@/components/ui/formStyles";
import type { Family } from "@/data/familyRepository";
import { FAMILY_MESSAGES } from "@/features/family/familyMessages";
import { useFreshFamily } from "@/features/family/useFreshFamily";

/** Reads the family again before showing what erasing would do to it. */
export default function FamilyCheck({ children }: { children: (family: Family) => ReactNode }) {
  const { state, retry } = useFreshFamily();

  if (state.status === "loading") return <div className="flex-1" aria-busy="true" />;
  if (state.status === "failed") {
    return (
      <>
        <p role="alert" className="text-danger font-bold">
          {FAMILY_MESSAGES[state.reason]}
        </p>
        <button type="button" onClick={retry} className={PRIMARY}>
          Réessayer
        </button>
      </>
    );
  }
  return children(state.family);
}
