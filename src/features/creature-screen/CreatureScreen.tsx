"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import Creature, { type CreatureHandle } from "@/components/creature/Creature";
import { PRIMARY } from "@/components/ui/formStyles";
import { pointsText, shortPointsText } from "@/domain/pointsText";
import ProgressGauge from "@/components/ui/ProgressGauge";
import {
  ACCESSORIES,
  type AccessoryId,
  EGG_CRACK_RATIO,
  CARE_POINTS,
  PALETTES,
  SPECIES,
  type StageId,
  STAGES,
} from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import type { Gift } from "@/data/pointsRepository";
import { accessoriesCrossed, unlockedAccessories } from "@/domain/accessories";
import { runningCountText } from "@/domain/mission";
import { giftGauge } from "@/domain/giftGauge";
import { isAboutToHatch, progressFor, stagesToCelebrate } from "@/domain/progress";
import {
  accessoriesCountText,
  hasNewAccessories,
  toggleAccessory,
  wornAccessories,
} from "@/domain/wardrobe";
import { wardrobeSeen } from "@/data/wardrobeSeen";
import { useChildren } from "@/features/children/ChildrenContext";
import CarePoints from "@/features/care/CarePoints";
import CareNotes from "@/features/care/CareNotes";
import CareRow from "@/features/care/CareRow";
import { ateText, cleanedText, sleepText } from "@/features/care/careMessages";
import NightSky from "@/features/care/NightSky";
import Poops from "@/features/care/Poops";
import { useFeeding } from "@/features/care/useFeeding";
import { useNight } from "@/features/care/useNight";
import { usePoops } from "@/features/care/usePoops";
import { useSleeping } from "@/features/care/useSleeping";
import AccessoryCelebration from "@/features/celebration/AccessoryCelebration";
import EvolutionCelebration from "@/features/celebration/EvolutionCelebration";
import GivePointsSheet from "@/features/give-points/GivePointsSheet";
import LaunchMissionSheet from "@/features/missions/LaunchMissionSheet";
import MissionBubble from "@/features/missions/MissionBubble";
import MissionCard from "@/features/missions/MissionCard";
import OtherMissions from "@/features/missions/OtherMissions";
import { useChildMissions } from "@/features/missions/useChildMissions";
import RoutineCard from "@/features/routines/RoutineCard";
import RoutineLine from "@/features/routines/RoutineLine";
import RoutinesSheet from "@/features/routines/RoutinesSheet";
import { useChildRoutines } from "@/features/routines/useChildRoutines";
import { routinesOf, useRoutines } from "@/features/routines/RoutinesContext";
import { routinesOfDay, todayRoutinesText, unfoldedRoutines } from "@/domain/routine";
import ActionBar from "./ActionBar";
import PrepareSheet from "./PrepareSheet";
import { totalOf, usePoints } from "@/features/points/PointsContext";
import { DATA_MESSAGES } from "@/features/messages/dataMessages";
import { POINTS_GIVE_MESSAGES } from "@/features/points/pointsMessages";
import { playSound } from "@/features/sound/soundPlayer";
import WardrobeSheet from "@/features/wardrobe/WardrobeSheet";
import { WARDROBE_MESSAGES } from "@/features/wardrobe/wardrobeMessages";

/** A celebration waiting to be shown, once the ones before it are closed; `rise` numbers the
 * rise of the total that brought it, so the same celebration twice in a row is shown twice. */
type Celebration = { rise: number } & (
  { kind: "stage"; id: StageId } | { kind: "accessory"; id: AccessoryId }
);

const [EGG, BABY] = STAGES;

/**
 * How long the total waits after a care (US-43), so its point and any celebration come once the
 * care is over: the meal's sway (`munch` in creature.module.css), a poop's spin (poop.module.css).
 */
const CARE_HOLD_MS = { meal: 2600, poop: 800 } as const;

/** A care's point, rising over the creature while the total waits for it. */
type CareHold = { key: number; totalBefore: number; points: number; until: number };

/**
 * A child's creature, its missions, its progress towards the next stage, and the « Donner des
 * points » and « Lancer une mission » sheets.
 */
export default function CreatureScreen({ child }: { child: Child }) {
  const { state, reload, give: givePoints, earned } = usePoints();
  const { dress } = useChildren();
  const missions = useChildMissions(child.id);
  const routines = useChildRoutines(child.id);
  const [wardrobeError, setWardrobeError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [routinesOpen, setRoutinesOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [chosenRoutine, setChosenRoutine] = useState<string | null>(null);
  const [prepareOpen, setPrepareOpen] = useState(false);
  const { state: routineState, reload: reloadRoutines } = useRoutines();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Shown one at a time: the new stage first, then each accessory in threshold order.
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const creature = useRef<CreatureHandle>(null);
  // Set at once, unlike state: a quick double tap must not give the points twice.
  const sendingNow = useRef(false);
  // What VoiceOver reads once the creature has eaten or a poop is cleaned (a new key reads it again).
  const [said, setSaid] = useState<{ key: number; text: string } | null>(null);
  const say = (text: string) => setSaid((last) => ({ key: (last?.key ?? 0) + 1, text }));
  const food = SPECIES.find(({ id }) => id === child.species)?.food;
  const saved = state.status === "ready" ? totalOf(state.totals, child.id) : null;
  // A care's point (US-43), saved with the care: counted at once, shown once the care is over.
  const [careHold, setCareHold] = useState<CareHold | null>(null);
  function rewardCare(care: keyof typeof CARE_HOLD_MS) {
    // A care during another keeps the total where it was before the first, until both are over.
    const end = Date.now() + CARE_HOLD_MS[care];
    setCareHold((hold) => ({
      key: (hold?.key ?? 0) + 1,
      totalBefore: hold?.totalBefore ?? saved ?? 0,
      points: (hold?.points ?? 0) + CARE_POINTS,
      until: Math.max(hold?.until ?? 0, end),
    }));
    earned({ childId: child.id, points: CARE_POINTS });
  }
  useEffect(() => {
    if (!careHold) return;
    const timer = setTimeout(() => setCareHold(null), careHold.until - Date.now());
    return () => clearTimeout(timer);
  }, [careHold]);
  const feeding = useFeeding(child.id, () => {
    if (food) creature.current?.eat(food);
    playSound("crunch");
    say(ateText(child.firstName, CARE_POINTS));
    rewardCare("meal");
  });
  // Going to bed, or waking up (US-41): the screen turns to night, or to day, at once.
  const sleeping = useSleeping(child.id, (asleep) => {
    playSound(asleep ? "night" : "morning");
    say(sleepText(child.firstName, asleep));
  });
  // A poop cleaned: once it has spun away, its point makes the creature jump with joy, with hearts.
  const poops = usePoops(child.id, () => {
    playSound("bubbles");
    say(cleanedText(child.firstName, CARE_POINTS));
    rewardCare("poop");
  });

  // The creature celebrates every rise of the total, whichever phone gave the points. While a
  // mission's bubble bursts, the total waits: its points come once the confetti have flown. So it
  // does while a finished routine's stars fly, and during a care, until the care is over.
  const total =
    saved === null
      ? null
      : missions.burst
        ? missions.burst.totalBefore
        : routines.finish
          ? routines.finish.totalBefore
          : careHold
            ? careHold.totalBefore
            : saved;
  const unlockedCount = unlockedAccessories(total ?? 0, ACCESSORIES).length;
  // What is new since the wardrobe was last opened on this phone gets a dot on « ＋ ».
  const unlockedSeen = useSyncExternalStore(
    wardrobeSeen.subscribe,
    () => wardrobeSeen.seen(child.id),
    () => null,
  );
  const newAccessories = hasNewAccessories(unlockedCount, unlockedSeen);
  useEffect(() => {
    if (wardrobeOpen) wardrobeSeen.mark(child.id, unlockedCount);
  }, [wardrobeOpen, child.id, unlockedCount]);
  const [seen, setSeen] = useState(total);
  const [reactions, setReactions] = useState(0);
  if (total !== seen) {
    // Adjusting state while rendering, as React recommends for values derived from props.
    setSeen(total);
    if (seen !== null && total !== null && total > seen) {
      setReactions((count) => count + 1);
      const unlocked = accessoriesCrossed(seen, total, ACCESSORIES);
      const added: Celebration[] = [
        ...stagesToCelebrate(seen, total, STAGES).map(
          ({ id }) => ({ rise: reactions, kind: "stage", id }) as const,
        ),
        ...unlocked.map(
          (accessory) => ({ rise: reactions, kind: "accessory", id: accessory.id }) as const,
        ),
      ];
      if (added.length > 0) setCelebrations((queue) => [...queue, ...added]);
    }
  }
  useEffect(() => {
    if (reactions > 0) creature.current?.react();
  }, [reactions]);
  // A mission done: the creature dances (an egg rocks with joy) while the bubble bursts.
  const bursting = missions.burst?.mission.id;
  useEffect(() => {
    if (bursting) creature.current?.dance();
  }, [bursting]);
  // A routine finished: the same dance, while the stars fly.
  const finishing = routines.finish?.routineId;
  useEffect(() => {
    if (finishing) creature.current?.dance();
  }, [finishing]);

  // A celebration wakes the creature up before it shows. An egg never sleeps.
  const hatched = total !== null && progressFor(total, STAGES).stage.id !== EGG.id;
  const asleep = sleeping.asleep && hatched;
  const celebrating = celebrations.length > 0;
  // Once per celebration: if waking up cannot be saved, it is not tried again and again.
  const first = celebrations[0];
  const celebrationKey = first ? `${first.rise}-${first.kind}-${first.id}` : null;
  const wakeForCelebration = useEffectEvent(() => sleeping.wake());
  useEffect(() => {
    if (celebrationKey) wakeForCelebration();
  }, [celebrationKey]);
  useNight(asleep && !celebrating);

  // Wait for the saved points rather than flash an egg with 0 points.
  if (state.status === "loading") return <main className="flex-1" aria-busy="true" />;
  if (state.status === "failed") {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <p role="alert" className="text-danger text-lg font-bold">
          {DATA_MESSAGES[state.reason]}
        </p>
        <button type="button" onClick={reload} className={PRIMARY}>
          Réessayer
        </button>
      </main>
    );
  }

  const { stage, next, pointsToNext } = progressFor(total ?? 0, STAGES);
  const gauge = giftGauge(total ?? 0, STAGES, ACCESSORIES);
  const palette = PALETTES.find((candidate) => candidate.id === child.color);
  const worn = wornAccessories(child.accessories, total ?? 0, ACCESSORIES).map(({ id }) => id);
  const celebration = celebrations[0];
  // The egg stays on screen until its hatching has been shown: the baby is a surprise.
  const hatching = celebrations.some(({ kind, id }) => kind === "stage" && id === BABY.id);
  const closeCelebration = () => setCelebrations((queue) => queue.slice(1));
  // The nearest first: the next gift of the stage, then the next stage, or every gift earned.
  const giftLine =
    gauge.pointsToGift === null ? null : `Encore ${pointsText(gauge.pointsToGift)} avant un cadeau`;
  const stageLine = next
    ? `Encore ${pointsText(pointsToNext)} avant ${next.label}`
    : giftLine
      ? null
      : "Tous les cadeaux sont gagnés !";

  const missionBusy =
    missions.withdrawal.busy || missions.completion.busy || missions.relaunching.busy;
  const missionError =
    missions.withdrawal.error ?? missions.completion.error ?? missions.relaunching.error;
  const unfolded = unfoldedRoutines(
    routines.shown.map(({ routine, ticked }) => ({
      id: routine.id,
      finished: ticked.length === routine.tasks.length,
    })),
    chosenRoutine,
  );
  const nothingWaits =
    missions.state.status === "ready" &&
    routineState.status === "ready" &&
    !missions.shown &&
    missions.others.length === 0 &&
    routines.shown.length === 0;
  // Nearest first, next to the stage; the other one under the gauge (US-49).
  const nearLine = giftLine ?? stageLine;
  const farLine = giftLine ? stageLine : null;

  function openSheet() {
    setError(null);
    setSheetOpen(true);
  }

  async function toggle(id: AccessoryId) {
    setWardrobeError(null);
    const result = await dress(child.id, toggleAccessory(child.accessories, id, ACCESSORIES));
    if (!result.ok) setWardrobeError(WARDROBE_MESSAGES[result.reason]);
  }

  async function give(gift: Gift) {
    if (sendingNow.current) return;
    sendingNow.current = true;
    setSending(true);
    setError(null);
    const result = await givePoints(child.id, gift);
    sendingNow.current = false;
    setSending(false);
    // Nothing was saved: the sheet stays open so the parent can try again.
    if (!result.ok) return setError(POINTS_GIVE_MESSAGES[result.reason]);
    // The new total makes the creature react, as for points given on the other phone.
    setSheetOpen(false);
  }

  return (
    <main
      data-night={asleep || undefined}
      className="relative isolate mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-4 px-6 pt-6 pb-0"
    >
      {asleep && <NightSky />}
      <header className="flex w-full items-center gap-2">
        <Link
          href="/"
          aria-label="Retour aux enfants"
          className="-ml-3 flex min-h-11 min-w-11 items-center justify-center text-3xl font-extrabold"
        >
          ‹
        </Link>
        {/* A long first name goes onto another line: the total and « Historique » keep theirs. */}
        <h1 className="min-w-0 flex-1 text-3xl font-extrabold tracking-tight [overflow-wrap:anywhere]">
          {child.firstName}
        </h1>
        <span
          className="bg-surface shrink-0 rounded-full px-3 py-1 text-lg font-extrabold whitespace-nowrap"
          data-testid="total"
        >
          {shortPointsText(total ?? 0)}
        </span>
        <Link
          href={`/enfants/${child.id}/historique`}
          className="-mr-3 flex min-h-11 shrink-0 items-center px-3 font-bold underline underline-offset-4"
        >
          Historique
        </Link>
      </header>
      {/* The scene (US-49): a fixed height, whatever shows in it. The creature takes the room left
          under the bubble, its care on either side and its poops on the ground. */}
      <div
        data-testid="scene"
        className="relative flex h-76 w-full flex-none flex-col items-center"
      >
        {missions.shown && (
          <MissionBubble
            key={missions.shown.id}
            mission={missions.shown}
            now={missions.now}
            color={palette?.body ?? "currentColor"}
            busy={missionBusy}
            error={missionError}
            actions={false}
            canRelaunch={missions.relaunching.allowed}
            onRelaunch={missions.relaunching.onRelaunch}
            bursting={missions.burst !== null}
            onComplete={() => missions.completion.onComplete(total ?? 0)}
            onWithdraw={missions.withdrawal.onWithdraw}
            onBurstEnd={missions.completion.onBurstEnd}
          />
        )}
        <div className="[container-type:size] relative flex min-h-0 w-full flex-1 items-end justify-center">
          <div className="relative" style={{ width: "min(100%, 20rem, calc(100cqh * 280 / 260))" }}>
            <Creature
              ref={creature}
              stage={hatching ? EGG.id : stage.id}
              species={child.species}
              color={child.color}
              accessories={worn}
              cracked={hatching || isAboutToHatch(total ?? 0, STAGES, EGG_CRACK_RATIO)}
              asleep={asleep && !hatching ? child.firstName : null}
              onTouch={() => playSound("tap")}
              interactive
              className="w-full"
            />
            {/* An egg is never fed, so has no poop; a hatching shows none either. */}
            {stage.id !== EGG.id && !hatching && (
              <Poops poops={poops.poops} onClean={poops.clean} onGone={poops.gone} />
            )}
            {careHold && <CarePoints key={careHold.key} points={careHold.points} />}
          </div>
          {/* An egg needs no care: its buttons come, read after the creature, once it has hatched (and its hatching is shown). */}
          {stage.id !== EGG.id && !hatching && (
            <CareRow
              ready={feeding.ready}
              failed={feeding.failed}
              full={feeding.full}
              busy={feeding.busy}
              onFeed={feeding.feed}
              asleep={asleep}
              sleepReady={sleeping.ready}
              onSleep={sleeping.toggle}
            />
          )}
        </div>
      </div>
      {stage.id !== EGG.id && !hatching && (
        <CareNotes
          failed={feeding.failed}
          onReload={feeding.reload}
          full={feeding.full}
          error={feeding.error}
          asleep={asleep}
          sleepError={sleeping.error}
        />
      )}
      {poops.error && (
        <p role="alert" className="text-danger text-center font-bold">
          {poops.error}
        </p>
      )}
      {/* Three lines at most (US-49): the stage and where it leads, the gauge, the next gift. */}
      <section aria-label="Progression" className="flex w-full flex-col gap-1.5">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-xl font-extrabold">{stage.label}</span>
          {nearLine && (
            <span
              data-testid="remaining"
              className={`text-right text-sm ${nearLine === giftLine || !next ? "font-extrabold" : "text-foreground/70 font-bold"}`}
            >
              {nearLine}
            </span>
          )}
        </p>
        <ProgressGauge
          ratio={gauge.ratio}
          color={palette?.body ?? "currentColor"}
          label={next ? `Progression vers ${next.label}` : "Progression"}
          valueText={[giftLine, stageLine]
            .filter(Boolean)
            .map((line, index) =>
              index === 0 ? line : line!.charAt(0).toLowerCase() + line!.slice(1),
            )
            .join(", ")}
          gifts={gauge.gifts}
          palette={palette}
        />
        {farLine && (
          <p data-testid="remaining-after" className="text-foreground/70 text-sm font-bold">
            {farLine}
          </p>
        )}
      </section>
      <p role="status" className="sr-only">
        {said && <span key={said.key}>{said.text}</span>}
      </p>
      {/* What waits for the child now (US-50), most urgent first: the mission of the bubble, the
          routines going on (only one unfolded, and the finished ones), then the other missions. */}
      <section aria-labelledby="now-title" className="flex w-full flex-col gap-2">
        <h2 id="now-title" className="text-lg font-extrabold">
          Maintenant
        </h2>
        {missions.completion.notice && (
          <p role="alert" className="text-danger text-center font-bold">
            {missions.completion.notice}
          </p>
        )}
        {missions.state.status === "failed" && (
          <p role="alert" className="text-danger text-center font-bold">
            Les missions n&apos;ont pas pu être lues.{" "}
            <button
              type="button"
              onClick={missions.reload}
              className="min-h-11 underline underline-offset-4"
            >
              Réessayer
            </button>
          </p>
        )}
        {routineState.status === "failed" && (
          <p role="alert" className="text-danger text-center font-bold">
            Les routines n&apos;ont pas pu être lues.{" "}
            <button
              type="button"
              onClick={reloadRoutines}
              className="min-h-11 underline underline-offset-4"
            >
              Réessayer
            </button>
          </p>
        )}
        {missions.shown && (
          <MissionCard
            key={missions.shown.id}
            mission={missions.shown}
            now={missions.now}
            busy={missionBusy}
            error={missionError}
            canRelaunch={missions.relaunching.allowed}
            onRelaunch={missions.relaunching.onRelaunch}
            bursting={missions.burst !== null}
            onComplete={() => missions.completion.onComplete(total ?? 0)}
            onWithdraw={missions.withdrawal.onWithdraw}
          />
        )}
        {routines.shown.map(({ routine, ticked }) => {
          const error = routines.errorRoutineId === routine.id ? routines.error : null;
          return unfolded.includes(routine.id) ? (
            <RoutineCard
              key={routine.id}
              routine={routine}
              firstName={child.firstName}
              ticked={ticked}
              onToggle={(index) => void routines.toggle(routine, index, total ?? 0)}
              finishing={finishing === routine.id}
              onFinishEnd={routines.onFinishEnd}
              error={error}
            />
          ) : (
            <RoutineLine
              key={routine.id}
              routine={routine}
              ticked={ticked}
              onUnfold={() => setChosenRoutine(routine.id)}
              error={error}
            />
          );
        })}
        <OtherMissions missions={missions.others} now={missions.now} onShow={missions.show} />
        {nothingWaits && (
          <p className="bg-surface text-foreground/70 rounded-3xl px-4 py-3 text-center font-bold">
            Rien en attente. Bravo {child.firstName} !
          </p>
        )}
      </section>
      <ActionBar
        onGive={openSheet}
        onPrepare={() => setPrepareOpen(true)}
        prepareLabel={`Préparer : mission, routines, garde-robe${newAccessories ? ", du nouveau" : ""}`}
        dot={newAccessories}
      />
      <PrepareSheet
        open={prepareOpen}
        onClose={() => setPrepareOpen(false)}
        items={[
          {
            label: "Lancer une mission",
            state: missions.running > 0 ? runningCountText(missions.running) : "Aucune en cours",
            // Read first: until then, how many run is not known.
            blocked:
              missions.state.status === "failed"
                ? "Les missions n'ont pas pu être lues."
                : missions.state.status !== "ready"
                  ? "Chargement…"
                  : missions.full
                    ? `${runningCountText(missions.running)} : c'est le maximum. Attends qu'une mission se termine.`
                    : null,
            onOpen: () => {
              setPrepareOpen(false);
              missions.sheet.onOpen();
            },
          },
          {
            label: "Routines",
            state:
              routineState.status === "ready"
                ? todayRoutinesText(
                    routinesOfDay(routinesOf(routineState, child.id), missions.now).length,
                  )
                : routineState.status === "failed"
                  ? "Les routines n'ont pas pu être lues."
                  : "Chargement…",
            onOpen: () => {
              setPrepareOpen(false);
              setRoutinesOpen(true);
            },
          },
          {
            label: "Garde-robe",
            state: newAccessories
              ? `${accessoriesCountText(unlockedCount)}, nouveau`
              : accessoriesCountText(unlockedCount),
            blocked:
              total === null
                ? "Chargement…"
                : unlockedCount === 0
                  ? "Les accessoires arrivent avec les points"
                  : null,
            dot: newAccessories,
            onOpen: () => {
              setPrepareOpen(false);
              setWardrobeError(null);
              setWardrobeOpen(true);
            },
          },
        ]}
      />
      <WardrobeSheet
        open={wardrobeOpen}
        onClose={() => setWardrobeOpen(false)}
        childName={child.firstName}
        total={total ?? 0}
        worn={worn}
        onToggle={(id) => void toggle(id)}
        error={wardrobeError}
      />
      <LaunchMissionSheet
        open={missions.sheet.open}
        busy={missions.sheet.busy}
        error={missions.sheet.error}
        onClose={missions.sheet.onClose}
        onLaunch={missions.sheet.onLaunch}
      />
      <RoutinesSheet child={child} open={routinesOpen} onClose={() => setRoutinesOpen(false)} />
      <GivePointsSheet
        open={sheetOpen}
        busy={sending}
        error={error}
        onClose={() => setSheetOpen(false)}
        onGive={(gift) => void give(gift)}
      />
      {celebration?.kind === "stage" && (
        <EvolutionCelebration
          key={`${celebration.rise}-stage-${celebration.id}`}
          stage={celebration.id}
          species={child.species}
          color={child.color}
          onClose={closeCelebration}
        />
      )}
      {celebration?.kind === "accessory" && (
        <AccessoryCelebration
          key={`${celebration.rise}-accessory-${celebration.id}`}
          accessory={celebration.id}
          color={child.color}
          onClose={closeCelebration}
        />
      )}
    </main>
  );
}
