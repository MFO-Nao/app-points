import type { ReactNode } from "react";
import AuthGate from "@/features/auth/AuthGate";
import ChildrenProvider from "@/features/children/ChildrenProvider";
import FamilyGate from "@/features/family/FamilyGate";
import PointsProvider from "@/features/points/PointsProvider";

/**
 * Every page of a parent's app: signed in, then inside a family, with its children and points.
 * Being a layout, these stay mounted when moving between pages, so they load once.
 */
export default function FamilyLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <FamilyGate>
        <ChildrenProvider>
          <PointsProvider>{children}</PointsProvider>
        </ChildrenProvider>
      </FamilyGate>
    </AuthGate>
  );
}
