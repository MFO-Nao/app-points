import { useCallback, useEffect, useState } from "react";
import { familyRepository, type Family, type FamilyFailure } from "@/data/familyRepository";

export type FreshFamily =
  | { status: "loading" }
  | { status: "failed"; reason: FamilyFailure }
  | { status: "ready"; family: Family };

/**
 * The family read again when a screen opens. The other parent may have joined or left since the app
 * was launched, and what erasing does depends on it.
 */
export function useFreshFamily(): { state: FreshFamily; retry: () => void } {
  const [state, setState] = useState<FreshFamily>({ status: "loading" });

  const load = useCallback(async () => {
    const result = await familyRepository.loadMyFamily();
    if (!result.ok) setState({ status: "failed", reason: result.reason });
    else if (result.value) setState({ status: "ready", family: result.value });
    else setState({ status: "failed", reason: "unknown" });
  }, []);

  useEffect(() => {
    // Reading the family is a network call: its result arrives after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  return {
    state,
    retry() {
      setState({ status: "loading" });
      void load();
    },
  };
}
