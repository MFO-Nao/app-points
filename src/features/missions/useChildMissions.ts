"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_RUNNING_MISSIONS } from "@/config/game";
import type { NewMission } from "@/data/missionsRepository";
import { canLaunchMission } from "@/domain/mission";
import { usePoints } from "@/features/points/PointsContext";
import { playSound } from "@/features/sound/soundPlayer";
import { missionsOf, useMissions } from "./MissionsContext";
import {
  MISSION_COMPLETE_MESSAGES,
  MISSION_LAUNCH_MESSAGES,
  MISSION_WITHDRAW_MESSAGES,
} from "./missionsMessages";
import { runningOf, type TimedMission } from "./missionTimes";
import { useNow } from "./useNow";

/** Longer than the burst of the bubble (mission-bubble.module.css), which normally ends it. */
const BURST_FALLBACK_MS = 2000;

/** A mission just done, bursting in its bubble; the total shown waits for the burst to end. */
export type Burst = { mission: TimedMission; totalBefore: number };

/**
 * A child's missions as their creature shows them: the one in the bubble (the next to end, unless
 * the parent chose another), the others, and what launching, completing or withdrawing one needs.
 */
export function useChildMissions(childId: string) {
  const {
    state,
    reload,
    launch: launchMission,
    complete: completeMission,
    withdraw: withdrawMission,
  } = useMissions();
  const { earned } = usePoints();
  const now = useNow();
  const running = runningOf(missionsOf(state, childId), now);
  const [chosen, setChosen] = useState<string | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  // A mission just done stays in the bubble while it bursts, then the next one takes its place.
  const shown = burst?.mission ?? running.find(({ id }) => id === chosen) ?? running[0] ?? null;
  const others = running.filter((mission) => mission.id !== shown?.id);
  const canLaunch =
    state.status === "ready" && canLaunchMission(running.length, MAX_RUNNING_MISSIONS);
  // The most missions are running: the button says why it does nothing.
  const full = state.status === "ready" && !canLaunch;

  const [sheetOpen, setSheetOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  // Set at once, unlike state: a quick double tap must not launch or reward a mission twice.
  const busy = useRef(false);

  // Should the burst's animation never end (animations turned off), the points come all the same.
  useEffect(() => {
    if (!burst) return;
    const timer = setTimeout(() => setBurst(null), BURST_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [burst]);

  function openSheet() {
    if (!canLaunch) return;
    setLaunchError(null);
    setSheetOpen(true);
  }

  async function launch(mission: NewMission) {
    if (busy.current) return;
    // The other parent may have launched one while the sheet was open.
    if (!canLaunchMission(running.length, MAX_RUNNING_MISSIONS)) {
      return setLaunchError(MISSION_LAUNCH_MESSAGES["too-many"]);
    }
    busy.current = true;
    setLaunching(true);
    setLaunchError(null);
    const result = await launchMission(childId, mission);
    busy.current = false;
    setLaunching(false);
    // Nothing was saved: the sheet stays open so the parent can try again.
    if (!result.ok) return setLaunchError(MISSION_LAUNCH_MESSAGES[result.reason]);
    setChosen(result.value.id);
    setSheetOpen(false);
  }

  async function complete(mission: TimedMission, totalBefore: number) {
    if (busy.current) return;
    busy.current = true;
    setCompleting(true);
    setCompleteError(null);
    setWithdrawError(null);
    const result = await completeMission(mission.id);
    busy.current = false;
    setCompleting(false);
    // No point was given: the mission stays (unless it is gone), with a message.
    if (!result.ok) return setCompleteError(MISSION_COMPLETE_MESSAGES[result.reason]);
    // The burst first holds the total where it was; the points are counted at once all the same.
    setBurst({ mission, totalBefore });
    earned(result.value);
    playSound("success");
  }

  async function withdraw(id: string) {
    if (busy.current) return;
    busy.current = true;
    setWithdrawing(true);
    setWithdrawError(null);
    setCompleteError(null);
    const result = await withdrawMission(id);
    busy.current = false;
    setWithdrawing(false);
    if (!result.ok) setWithdrawError(MISSION_WITHDRAW_MESSAGES[result.reason]);
  }

  return {
    state,
    reload,
    now,
    shown,
    others,
    show(id: string) {
      if (burst) return;
      setChosen(id);
      setWithdrawError(null);
      setCompleteError(null);
    },
    canLaunch,
    full,
    running: running.length,
    burst,
    sheet: {
      open: sheetOpen,
      busy: launching,
      error: launchError,
      onOpen: openSheet,
      onClose: () => setSheetOpen(false),
      onLaunch: (mission: NewMission) => void launch(mission),
    },
    completion: {
      busy: completing,
      error: completeError,
      /** `totalBefore`: the child's total now, held on screen while the bubble bursts. */
      onComplete(totalBefore: number) {
        if (shown && !burst) void complete(shown, totalBefore);
      },
      /** The bubble has burst: the total may now rise, with the usual celebrations. */
      onBurstEnd: () => setBurst(null),
    },
    withdrawal: {
      busy: withdrawing,
      error: withdrawError,
      onWithdraw: () => {
        if (shown && !burst) void withdraw(shown.id);
      },
    },
  };
}
