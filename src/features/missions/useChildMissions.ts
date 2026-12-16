"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_RUNNING_MISSIONS } from "@/config/game";
import type { NewMission } from "@/data/missionsRepository";
import { canLaunchMission, isRunning, nextEnd } from "@/domain/mission";
import { usePoints } from "@/features/points/PointsContext";
import { playSound } from "@/features/sound/soundPlayer";
import { missionsOf, useMissions } from "./MissionsContext";
import {
  MISSION_COMPLETE_MESSAGES,
  MISSION_LAUNCH_MESSAGES,
  MISSION_RELAUNCH_MESSAGES,
  MISSION_CLOSE_MESSAGES,
  MISSION_WITHDRAW_MESSAGES,
} from "./missionsMessages";
import { timed, visibleOf, type TimedMission } from "./missionTimes";
import { useNow } from "./useNow";

/** Longer than the burst of the bubble (mission-bubble.module.css), which normally ends it. */
const BURST_FALLBACK_MS = 2000;

/** A mission just done, bursting in its bubble; the total shown waits for the burst to end. */
export type Burst = { mission: TimedMission; totalBefore: number };

/**
 * A child's missions as their creature shows them: the one in the bubble (the next to end, unless
 * the parent chose another; it stays there when its time is over), the others, and what launching,
 * completing, relaunching, closing or withdrawing one needs.
 */
export function useChildMissions(childId: string) {
  const {
    state,
    reload,
    launch: launchMission,
    complete: completeMission,
    relaunch: relaunchMission,
    withdraw: withdrawMission,
  } = useMissions();
  const { earned } = usePoints();
  const missions = missionsOf(state, childId).map(timed);
  // Read again right at the next end, so a mission is over on screen when it is in the database.
  const now = useNow(nextEnd(missions, new Date()));
  const visible = visibleOf(missionsOf(state, childId), now);
  const running = visible.filter((mission) => isRunning(mission, now));
  const [chosen, setChosen] = useState<string | null>(null);
  const [burst, setBurst] = useState<Burst | null>(null);
  // The bubble shows the mission the parent chose, else the next to end; a mission over takes it
  // only when none is running. A mission just done stays in the bubble while it bursts.
  const shown = burst?.mission ?? visible.find(({ id }) => id === chosen) ?? visible[0] ?? null;
  const others = visible.filter((mission) => mission.id !== shown?.id);
  const canLaunch =
    state.status === "ready" && canLaunchMission(running.length, MAX_RUNNING_MISSIONS);
  // The most missions are running: the button says why it does nothing.
  const full = state.status === "ready" && !canLaunch;

  const [sheetOpen, setSheetOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  // Tied to its mission: a message about a mission gone must not seem to speak of the next one.
  const [completeError, setCompleteError] = useState<{ id: string; text: string } | null>(null);
  const [relaunching, setRelaunching] = useState(false);
  const [relaunchError, setRelaunchError] = useState<{ id: string; text: string } | null>(null);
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
    if (!result.ok) {
      return setCompleteError({ id: mission.id, text: MISSION_COMPLETE_MESSAGES[result.reason] });
    }
    // The burst first holds the total where it was; the points are counted at once all the same.
    setBurst({ mission, totalBefore });
    earned(result.value);
    playSound("success");
  }

  async function relaunch(id: string) {
    if (busy.current) return;
    // The other parent may have launched one meanwhile.
    if (!canLaunchMission(running.length, MAX_RUNNING_MISSIONS)) {
      return setRelaunchError({ id, text: MISSION_RELAUNCH_MESSAGES["too-many"] });
    }
    busy.current = true;
    setRelaunching(true);
    setRelaunchError(null);
    setWithdrawError(null);
    const result = await relaunchMission(id);
    busy.current = false;
    setRelaunching(false);
    if (!result.ok) setRelaunchError({ id, text: MISSION_RELAUNCH_MESSAGES[result.reason] });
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
    if (!result.ok) {
      // Over, the mission is closed rather than withdrawn: the message says the word touched.
      const over = visible.some((mission) => mission.id === id && !isRunning(mission, new Date()));
      setWithdrawError((over ? MISSION_CLOSE_MESSAGES : MISSION_WITHDRAW_MESSAGES)[result.reason]);
    }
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
      setRelaunchError(null);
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
      /** Why the mission in the bubble gave no point. */
      error: completeError && completeError.id === shown?.id ? completeError.text : null,
      /** Why a mission that has left the bubble (done elsewhere, over, withdrawn) gave no point. */
      notice:
        completeError && !visible.some(({ id }) => id === completeError.id)
          ? completeError.text
          : null,
      /** `totalBefore`: the child's total now, held on screen while the bubble bursts. */
      onComplete(totalBefore: number) {
        if (shown && !burst) void complete(shown, totalBefore);
      },
      /** The bubble has burst: the total may now rise, with the usual celebrations. */
      onBurstEnd: () => setBurst(null),
    },
    relaunching: {
      busy: relaunching,
      /** Relaunching is possible while the child has room for one more mission running. */
      allowed: canLaunch,
      error: relaunchError && relaunchError.id === shown?.id ? relaunchError.text : null,
      onRelaunch: () => {
        if (shown && !burst) void relaunch(shown.id);
      },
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
