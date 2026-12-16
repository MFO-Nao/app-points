"use client";

import { useRef, useState } from "react";
import Creature, { type CreatureHandle } from "@/components/creature/Creature";
import { pointsText } from "@/components/ui/pointsText";
import {
  DEFAULT_POINTS_PER_GIFT,
  MISSION_DURATIONS_MINUTES,
  PALETTES,
  SPECIES,
  STAGES,
} from "@/config/game";
import type { Mission } from "@/data/missionsRepository";
import MissionBubble from "./MissionBubble";
import { missionStatus } from "@/domain/mission";
import { timed } from "./missionTimes";
import { useNow } from "./useNow";

const [DURATION] = MISSION_DURATIONS_MINUTES;
const MINUTE_MS = 60_000;

/** Where the demo stands: a mission running, bursting once done, done, over, or closed. */
type Phase = "running" | "bursting" | "done" | "expired" | "closed" | "withdrawn";

/** A made-up mission, starting at `start` (ms): nothing is saved, no child gets points. */
function demoMission(start: number): Mission {
  return {
    id: "demo-mission",
    childId: "demo-child",
    title: "Ranger ta chambre",
    points: DEFAULT_POINTS_PER_GIFT,
    durationMinutes: DURATION,
    createdAt: new Date(start).toISOString(),
    endsAt: new Date(start + DURATION * MINUTE_MS).toISOString(),
    done: false,
  };
}

/** The demo's mission and creature: done with confetti and a dance, or over, relaunched, closed. */
export default function MissionDemoPlay() {
  const now = useNow();
  const creature = useRef<CreatureHandle>(null);
  const [phase, setPhase] = useState<Phase>("running");
  const [start, setStart] = useState(() => now.getTime());
  // A new bubble for each new mission; the same one while its time passes, so it visibly deflates.
  const [round, setRound] = useState(0);
  const mission = timed(demoMission(start));

  function restart() {
    setStart(now.getTime());
    setRound((count) => count + 1);
    setPhase("running");
  }

  // Relaunched, the same bubble swells again; only its time starts over.
  function relaunch() {
    setStart(now.getTime());
    setPhase("running");
  }

  function complete() {
    setPhase("bursting");
    creature.current?.dance();
  }

  function letTimePass() {
    // Started long enough ago for its time to be over.
    setStart(now.getTime() - (DURATION + 1) * MINUTE_MS);
    setPhase("expired");
  }

  const showBubble = phase === "running" || phase === "bursting" || phase === "expired";
  // Over by itself, or after « Faire passer le temps »: read from the mission, like the real one.
  const over = phase !== "bursting" && missionStatus(mission, now) === "expired";

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-3">
      {showBubble && (
        <MissionBubble
          key={round}
          mission={mission}
          now={now}
          color={PALETTES[0].body}
          busy={false}
          error={null}
          canRelaunch
          bursting={phase === "bursting"}
          onComplete={complete}
          onRelaunch={relaunch}
          // Over, the mission is closed; running, a parent withdraws it.
          onWithdraw={() => setPhase(over ? "closed" : "withdrawn")}
          onBurstEnd={() => setPhase("done")}
        />
      )}
      <Creature
        ref={creature}
        species={SPECIES[0].id}
        stage={STAGES[1].id}
        color={PALETTES[0].id}
        interactive
        className="w-full max-w-60"
      />
      {phase === "done" && (
        <p role="status" className="font-bold">
          Mission accomplie : {pointsText(mission.mission.points)} pour la créature.
        </p>
      )}
      {(phase === "closed" || phase === "withdrawn") && (
        <p role="status" className="font-bold">
          {phase === "closed" ? "Mission fermée" : "Mission retirée"} : aucun point ne bouge.
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        {phase === "running" && !over && (
          <button
            type="button"
            onClick={letTimePass}
            className="min-h-11 rounded-2xl bg-white px-5 font-bold"
          >
            Faire passer le temps
          </button>
        )}
        {(phase === "done" || phase === "closed" || phase === "withdrawn") && (
          <button
            type="button"
            onClick={restart}
            className="bg-foreground text-background min-h-11 rounded-2xl px-5 font-bold"
          >
            Nouvelle mission
          </button>
        )}
      </div>
    </div>
  );
}
