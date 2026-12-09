"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { PRIMARY } from "@/components/ui/formStyles";
import { familyRepository, type Family, type FamilyFailure } from "@/data/familyRepository";
import { FamilyContext } from "./FamilyContext";
import FamilySetupScreen from "./FamilySetupScreen";
import { FAMILY_MESSAGES } from "./familyMessages";

type FamilyState =
  | { status: "loading" }
  | { status: "failed"; reason: FamilyFailure }
  | { status: "none" }
  | { status: "ready"; family: Family };

/** Shows its children to a parent who has a family, the create-or-join screen otherwise. */
export default function FamilyGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FamilyState>({ status: "loading" });

  const load = useCallback(async () => {
    const result = await familyRepository.loadMyFamily();
    if (!result.ok) setState({ status: "failed", reason: result.reason });
    else if (result.value) setState({ status: "ready", family: result.value });
    else setState({ status: "none" });
  }, []);

  useEffect(() => {
    // Reading the family is a network call: its result arrives after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (state.status === "loading") return <main className="flex-1" aria-busy="true" />;
  if (state.status === "none") {
    return <FamilySetupScreen onReady={(family) => setState({ status: "ready", family })} />;
  }
  if (state.status === "failed") {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <p role="alert" className="text-danger text-lg font-bold">
          {FAMILY_MESSAGES[state.reason]}
        </p>
        <button
          type="button"
          onClick={() => {
            setState({ status: "loading" });
            void load();
          }}
          className={PRIMARY}
        >
          Réessayer
        </button>
      </main>
    );
  }
  return <FamilyContext value={state.family}>{children}</FamilyContext>;
}
