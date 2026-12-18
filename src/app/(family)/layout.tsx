import type { ReactNode } from "react";
import AuthGate from "@/features/auth/AuthGate";
import MealsProvider from "@/features/care/MealsProvider";
import SleepsProvider from "@/features/care/SleepsProvider";
import ChildrenProvider from "@/features/children/ChildrenProvider";
import FamilyGate from "@/features/family/FamilyGate";
import MissionsProvider from "@/features/missions/MissionsProvider";
import RoutinesProvider from "@/features/routines/RoutinesProvider";
import PointsProvider from "@/features/points/PointsProvider";
import SoundUnlocker from "@/features/sound/SoundUnlocker";

/**
 * Every page of a parent's app: signed in, then inside a family, with its children, points,
 * missions, routines and the creatures' meals.
 * Being a layout, these stay mounted when moving between pages, so they load once.
 */
export default function FamilyLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <FamilyGate>
        <ChildrenProvider>
          <PointsProvider>
            <MissionsProvider>
              <RoutinesProvider>
                <MealsProvider>
                  <SleepsProvider>
                    <SoundUnlocker />
                    {children}
                  </SleepsProvider>
                </MealsProvider>
              </RoutinesProvider>
            </MissionsProvider>
          </PointsProvider>
        </ChildrenProvider>
      </FamilyGate>
    </AuthGate>
  );
}
