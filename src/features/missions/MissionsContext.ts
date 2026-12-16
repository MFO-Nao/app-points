"use client";

import { createContext, useContext } from "react";
import type {
  CompleteFailure,
  LaunchFailure,
  Mission,
  NewMission,
  RelaunchFailure,
} from "@/data/missionsRepository";
import type { PointEvent } from "@/data/pointsRepository";
import type { Result } from "@/data/result";
import type { MissionsState } from "./missionsStore";

export type MissionsStore = {
  state: MissionsState;
  /** Reads the missions again, for example after a network failure. */
  reload(): void;
  /** Launches a mission for a child; once saved, it is among the missions. */
  launch(childId: string, mission: NewMission): Promise<Result<Mission, LaunchFailure>>;
  /** Gives a running mission's points, once; once saved, the mission is done. */
  complete(id: string): Promise<Result<PointEvent, CompleteFailure>>;
  /** Starts an expired mission again, the same, from now. */
  relaunch(id: string): Promise<Result<Mission, RelaunchFailure>>;
  /** Withdraws (or closes) a mission; once done, it has left the missions. */
  withdraw(id: string): Promise<Result<void>>;
};

/** The family's missions, provided by MissionsProvider in the parent pages' layout. */
export const MissionsContext = createContext<MissionsStore | null>(null);

export function useMissions(): MissionsStore {
  const store = useContext(MissionsContext);
  if (!store) throw new Error("useMissions must be used inside MissionsProvider");
  return store;
}

/** A child's missions, or none while they are read or could not be. */
export function missionsOf(state: MissionsState, childId: string): readonly Mission[] {
  return state.status === "ready" ? state.missions.filter((m) => m.childId === childId) : [];
}
