"use client";

import { createContext, useContext } from "react";
import type { AccessoryId } from "@/config/game";
import type { Child, ChildrenFailure, ChildrenResult } from "@/data/childrenRepository";

export type ChildrenState =
  | { status: "loading" }
  | { status: "failed"; reason: ChildrenFailure }
  | { status: "ready"; children: Child[] };

export type ChildrenStore = {
  state: ChildrenState;
  /** Reads the list again, for example after a network failure. */
  reload(): void;
  /** Reads the list again without hiding the one on screen. True once the list is up to date. */
  refresh(): Promise<boolean>;
  /** Shows a child the parent just added, without reading the whole list again. */
  added(child: Child): void;
  /** Changes what a child wears: shown at once, put back as it was if it cannot be saved. */
  dress(childId: string, accessories: AccessoryId[]): Promise<ChildrenResult<void>>;
};

/** The children of the family, provided by ChildrenProvider in the parent pages' layout. */
export const ChildrenContext = createContext<ChildrenStore | null>(null);

export function useChildren(): ChildrenStore {
  const store = useContext(ChildrenContext);
  if (!store) throw new Error("useChildren must be used inside ChildrenProvider");
  return store;
}
