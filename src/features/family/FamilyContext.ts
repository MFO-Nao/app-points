"use client";

import { createContext, useContext } from "react";
import type { Family } from "@/data/familyRepository";

/** The signed-in parent's family, provided by FamilyGate. */
export const FamilyContext = createContext<Family | null>(null);

export function useFamily(): Family {
  const family = useContext(FamilyContext);
  if (!family) throw new Error("useFamily must be used inside FamilyGate");
  return family;
}
