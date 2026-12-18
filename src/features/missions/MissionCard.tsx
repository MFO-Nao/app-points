"use client";

import { pointsText } from "@/domain/pointsText";
import { missionStatus } from "@/domain/mission";
import MissionActions from "./MissionActions";
import type { TimedMission } from "./missionTimes";

type MissionCardProps = {
  mission: TimedMission;
  now: Date;
  busy: boolean;
  error: string | null;
  canRelaunch: boolean;
  onRelaunch: () => void;
  bursting: boolean;
  onComplete: () => void;
  onWithdraw: () => void;
};

/**
 * The mission of the bubble, first in « Maintenant » (US-50): « Fait » once it is done, or
 * withdrawn; once its time is over, relaunched or closed. Its errors are written in the card.
 */
export default function MissionCard({
  mission: { mission, endsAt, done },
  now,
  bursting,
  ...actions
}: MissionCardProps) {
  const expired = !bursting && missionStatus({ endsAt, done }, now) === "expired";
  return (
    <section
      aria-label="Mission à faire"
      className="bg-surface flex w-full flex-col items-center gap-1 rounded-3xl px-4 pt-3 pb-1"
    >
      <p className="flex w-full flex-col">
        <span className="font-extrabold">
          {expired ? "Le temps est passé" : "Mission accomplie ?"}
        </span>
        <span className="text-foreground/70 text-sm font-bold [overflow-wrap:anywhere]">
          {mission.title} · {pointsText(mission.points)}
        </span>
      </p>
      <MissionActions expired={expired} bursting={bursting} compact {...actions} />
    </section>
  );
}
