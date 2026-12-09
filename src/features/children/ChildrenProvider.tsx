"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { childrenRepository, type Child } from "@/data/childrenRepository";
import { ChildrenContext, type ChildrenState } from "./ChildrenContext";

/** Loads the family's children once for every parent page, and keeps the list in step. */
export default function ChildrenProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ChildrenState>({ status: "loading" });

  const load = useCallback(async () => {
    const result = await childrenRepository.listChildren();
    setState(
      result.ok
        ? { status: "ready", children: result.value }
        : { status: "failed", reason: result.reason },
    );
  }, []);

  useEffect(() => {
    // Reading the children is a network call: its result arrives after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const store = useMemo(
    () => ({
      state,
      reload() {
        setState({ status: "loading" });
        void load();
      },
      added(child: Child) {
        // Without a loaded list, the new child alone would hide the others: read them all again.
        if (state.status !== "ready") {
          setState({ status: "loading" });
          void load();
          return;
        }
        setState((current) =>
          current.status === "ready"
            ? { status: "ready", children: [...current.children, child] }
            : current,
        );
      },
    }),
    [state, load],
  );

  return <ChildrenContext value={store}>{children}</ChildrenContext>;
}
