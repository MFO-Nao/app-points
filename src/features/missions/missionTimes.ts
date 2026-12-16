import type { Mission } from "@/data/missionsRepository";
import { runningMissions, visibleMissions, type MissionTimes } from "@/domain/mission";

/** A mission with its times read as dates, for the rules of src/domain/mission.ts. */
export type TimedMission = MissionTimes & { id: string; done: boolean; mission: Mission };

export function timed(mission: Mission): TimedMission {
  return {
    id: mission.id,
    done: mission.done,
    mission,
    createdAt: new Date(mission.createdAt),
    endsAt: new Date(mission.endsAt),
  };
}

/** A child's missions not done: running, the one ending first first, then those over. */
export function visibleOf(missions: readonly Mission[], now: Date): TimedMission[] {
  return visibleMissions(missions.map(timed), now);
}

/** A child's missions still running at `now`, the one ending first first. */
export function runningOf(missions: readonly Mission[], now: Date): TimedMission[] {
  return runningMissions(missions.map(timed), now);
}
