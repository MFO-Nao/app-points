"use client";

import { useRef, useState } from "react";
import { MAX_RUNNING_MISSIONS } from "@/config/game";
import type { NewMission } from "@/data/missionsRepository";
import { canLaunchMission } from "@/domain/mission";
import { missionsOf, useMissions } from "./MissionsContext";
import { MISSION_LAUNCH_MESSAGES, MISSION_WITHDRAW_MESSAGES } from "./missionsMessages";
import { runningOf } from "./missionTimes";
import { useNow } from "./useNow";

/**
 * A child's missions as their creature shows them: the one in the bubble (the next to end, unless
 * the parent chose another), the others, and what launching or withdrawing one needs.
 */
export function useChildMissions(childId: string) {
  const { state, reload, launch: launchMission, withdraw: withdrawMission } = useMissions();
  const now = useNow();
  const running = runningOf(missionsOf(state, childId), now);
  const [chosen, setChosen] = useState<string | null>(null);
  const shown = running.find(({ id }) => id === chosen) ?? running[0] ?? null;
  const others = running.filter((mission) => mission !== shown);
  const canLaunch =
    state.status === "ready" && canLaunchMission(running.length, MAX_RUNNING_MISSIONS);
  // The most missions are running: the button says why it does nothing.
  const full = state.status === "ready" && !canLaunch;

  const [sheetOpen, setSheetOpen] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  // Set at once, unlike state: a quick double tap must not launch the mission twice.
  const busy = useRef(false);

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

  async function withdraw(id: string) {
    if (busy.current) return;
    busy.current = true;
    setWithdrawing(true);
    setWithdrawError(null);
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
      setChosen(id);
      setWithdrawError(null);
    },
    canLaunch,
    full,
    running: running.length,
    sheet: {
      open: sheetOpen,
      busy: launching,
      error: launchError,
      onOpen: openSheet,
      onClose: () => setSheetOpen(false),
      onLaunch: (mission: NewMission) => void launch(mission),
    },
    withdrawal: {
      busy: withdrawing,
      error: withdrawError,
      onWithdraw: () => {
        if (shown) void withdraw(shown.id);
      },
    },
  };
}
