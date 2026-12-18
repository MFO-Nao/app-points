"use client";

import { missionStatus, remainingText } from "@/domain/mission";
import type { TimedMission } from "./missionTimes";

type OtherMissionsProps = {
  missions: readonly TimedMission[];
  now: Date;
  /** Shows a mission in the creature's bubble. */
  onShow: (id: string) => void;
};

/** The child's other missions, a line each, last in « Maintenant » (US-50): a tap shows one in the bubble. */
export default function OtherMissions({ missions, now, onShow }: OtherMissionsProps) {
  if (missions.length === 0) return null;
  return (
    <ul aria-label="Autres missions" className="flex w-full flex-col gap-2">
      {missions.map(({ id, mission, endsAt, done }) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => onShow(id)}
            className="bg-surface flex min-h-12 w-full items-center rounded-3xl px-4 text-left font-bold active:scale-[0.98]"
          >
            <span className="min-w-0 flex-1 truncate pr-3">{mission.title}</span>
            <span className="sr-only">, </span>
            <span className="text-foreground/70 shrink-0 text-sm">
              {missionStatus({ endsAt, done }, now) === "expired"
                ? "temps passé"
                : remainingText(endsAt, now)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
