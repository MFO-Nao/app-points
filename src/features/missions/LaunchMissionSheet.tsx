"use client";

import BottomSheet from "@/components/ui/BottomSheet";
import type { NewMission } from "@/data/missionsRepository";
import LaunchMissionForm from "./LaunchMissionForm";

type LaunchMissionSheetProps = {
  open: boolean;
  /** The mission is being saved: the button waits, so a double tap launches it only once. */
  busy: boolean;
  /** Why the last mission could not be launched, or null. */
  error: string | null;
  onClose: () => void;
  onLaunch: (mission: NewMission) => void;
};

/** « Lancer une mission » sheet: what, how long and how many points, afresh each time it opens. */
export default function LaunchMissionSheet({
  open,
  busy,
  error,
  onClose,
  onLaunch,
}: LaunchMissionSheetProps) {
  return (
    <BottomSheet open={open} title="Lancer une mission" busy={busy} onClose={onClose}>
      <LaunchMissionForm busy={busy} error={error} onLaunch={onLaunch} />
    </BottomSheet>
  );
}
