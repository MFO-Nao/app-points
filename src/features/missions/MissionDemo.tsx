"use client";

import { useSyncExternalStore } from "react";
import MissionDemoPlay from "./MissionDemoPlay";

const noSubscription = () => () => {};

/**
 * A mission in the creature's bubble, to see it done (confetti and a dance) or its time pass
 * (the bubble deflates, then « Relancer » or « Fermer »), without an account or real points. It
 * reads the time, so it is drawn in the browser only: never at build, never twice differently.
 */
export default function MissionDemo() {
  const inBrowser = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return (
    <section aria-labelledby="missions" className="flex flex-col gap-4">
      <h2 id="missions" className="text-xl font-bold">
        Missions
      </h2>
      <p className="text-foreground/70">
        Une mission fictive : touche « Mission accomplie », ou fais passer le temps. Aucun point
        n&apos;est donné.
      </p>
      {inBrowser && <MissionDemoPlay />}
    </section>
  );
}
