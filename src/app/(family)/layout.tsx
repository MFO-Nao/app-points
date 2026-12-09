import type { ReactNode } from "react";
import AuthGate from "@/features/auth/AuthGate";
import FamilyGate from "@/features/family/FamilyGate";

/**
 * Every page of a parent's app: signed in, then inside a family. Being a layout, the
 * gates stay mounted when moving between these pages, so the family loads once.
 */
export default function FamilyLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <FamilyGate>{children}</FamilyGate>
    </AuthGate>
  );
}
