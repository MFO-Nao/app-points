"use client";

import { useEffect } from "react";
import { unlockAudioOnFirstTouch } from "./soundPlayer";

/** Starts the audio on the first touch, so sounds can play later without one (Safari's rule). */
export default function SoundUnlocker() {
  useEffect(() => unlockAudioOnFirstTouch(), []);
  return null;
}
