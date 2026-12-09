import type { ReactNode } from "react";
import AuthGate from "@/features/auth/AuthGate";
import ChildrenProvider from "@/features/children/ChildrenProvider";
import FamilyGate from "@/features/family/FamilyGate";

/**
 * Every page of a parent's app: signed in, then inside a family, with its children.
 * Being a layout, these stay mounted when moving between pages, so they load once.
 */
export default function FamilyLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <FamilyGate>
        <ChildrenProvider>{children}</ChildrenProvider>
      </FamilyGate>
    </AuthGate>
  );
}
