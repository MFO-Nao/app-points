"use client";

import { createContext, useContext } from "react";
import type { Child, ChildrenFailure } from "@/data/childrenRepository";

export type ChildrenState =
  | { status: "loading" }
  | { status: "failed"; reason: ChildrenFailure }
  | { status: "ready"; children: Child[] };

export type ChildrenStore = {
  state: ChildrenState;
  /** Reads the list again, for example after a network failure. */
  reload(): void;
  /** Shows a child the parent just added, without reading the whole list again. */
  added(child: Child): void;
};

/** The children of the family, provided by ChildrenProvider in the parent pages' layout. */
export const ChildrenContext = createContext<ChildrenStore | null>(null);

export function useChildren(): ChildrenStore {
  const store = useContext(ChildrenContext);
  if (!store) throw new Error("useChildren must be used inside ChildrenProvider");
  return store;
}
