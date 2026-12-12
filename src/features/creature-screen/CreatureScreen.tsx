"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Creature, { type CreatureHandle } from "@/components/creature/Creature";
import { PRIMARY } from "@/components/ui/formStyles";
import ProgressGauge from "@/components/ui/ProgressGauge";
import {
  ACCESSORIES,
  type AccessoryId,
  type CategoryId,
  EGG_CRACK_RATIO,
  PALETTES,
  type StageId,
  STAGES,
} from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import { accessoriesCrossed } from "@/domain/accessories";
import { isAboutToHatch, progressFor, stageCrossed } from "@/domain/progress";
import { toggleAccessory, wornAccessories } from "@/domain/wardrobe";
import { useChildren } from "@/features/children/ChildrenContext";
import AccessoryCelebration from "@/features/celebration/AccessoryCelebration";
import EvolutionCelebration from "@/features/celebration/EvolutionCelebration";
import GivePointsSheet from "@/features/give-points/GivePointsSheet";
import { totalOf, usePoints } from "@/features/points/PointsContext";
import { POINTS_GIVE_MESSAGES, POINTS_LOAD_MESSAGES } from "@/features/points/pointsMessages";
import { playSound } from "@/features/sound/soundPlayer";
import Wardrobe from "@/features/wardrobe/Wardrobe";
import { WARDROBE_MESSAGES } from "@/features/wardrobe/wardrobeMessages";

/** A celebration waiting to be shown, once the ones before it are closed; `rise` numbers the
 * rise of the total that brought it, so the same celebration twice in a row is shown twice. */
type Celebration = { rise: number } & (
  { kind: "stage"; id: StageId } | { kind: "accessory"; id: AccessoryId }
);

const [EGG, BABY] = STAGES;

/** A child's creature, its progress towards the next stage, and the « Donner des points » sheet. */
export default function CreatureScreen({ child }: { child: Child }) {
  const { state, reload, give: givePoints } = usePoints();
  const { dress } = useChildren();
  const [wardrobeError, setWardrobeError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Shown one at a time: the new stage first, then each accessory in threshold order.
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const creature = useRef<CreatureHandle>(null);
  // Set at once, unlike state: a quick double tap must not give the points twice.
  const sendingNow = useRef(false);

  // The creature celebrates every rise of the total, whichever phone gave the points.
  const total = state.status === "ready" ? totalOf(state.totals, child.id) : null;
  const [seen, setSeen] = useState(total);
  const [reactions, setReactions] = useState(0);
  if (total !== seen) {
    // Adjusting state while rendering, as React recommends for values derived from props.
    setSeen(total);
    if (seen !== null && total !== null && total > seen) {
      setReactions((count) => count + 1);
      const reached = stageCrossed(seen, total, STAGES);
      const unlocked = accessoriesCrossed(seen, total, ACCESSORIES);
      // Out of the egg, the hatching always comes first, even when the points lead further: it is
      // where the species is announced.
      const hatched = reached && progressFor(seen, STAGES).stage.id === EGG.id;
      const stages = hatched && reached.id !== BABY.id ? [BABY, reached] : reached ? [reached] : [];
      const added: Celebration[] = [
        ...stages.map(({ id }) => ({ rise: reactions, kind: "stage", id }) as const),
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

  // Wait for the saved points rather than flash an egg with 0 points.
  if (state.status === "loading") return <main className="flex-1" aria-busy="true" />;
  if (state.status === "failed") {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <p role="alert" className="text-danger text-lg font-bold">
          {POINTS_LOAD_MESSAGES[state.reason]}
        </p>
        <button type="button" onClick={reload} className={PRIMARY}>
          Réessayer
        </button>
      </main>
    );
  }

  const { stage, next, pointsToNext, ratio } = progressFor(total ?? 0, STAGES);
  const palette = PALETTES.find((candidate) => candidate.id === child.color);
  const worn = wornAccessories(child.accessories, total ?? 0, ACCESSORIES).map(({ id }) => id);
  const celebration = celebrations[0];
  // The egg stays on screen until its hatching has been shown: the baby is a surprise.
  const hatching = celebrations.some(({ kind, id }) => kind === "stage" && id === BABY.id);
  const closeCelebration = () => setCelebrations((queue) => queue.slice(1));
  const remaining = next
    ? `Encore ${pointsToNext} points avant ${next.label}`
    : "Forme finale atteinte";

  function openSheet() {
    setError(null);
    setSheetOpen(true);
  }

  async function toggle(id: AccessoryId) {
    setWardrobeError(null);
    const result = await dress(child.id, toggleAccessory(child.accessories, id, ACCESSORIES));
    if (!result.ok) setWardrobeError(WARDROBE_MESSAGES[result.reason]);
  }

  async function give(categoryId: CategoryId) {
    if (sendingNow.current) return;
    sendingNow.current = true;
    setSending(true);
    setError(null);
    const result = await givePoints(child.id, categoryId);
    sendingNow.current = false;
    setSending(false);
    // Nothing was saved: the sheet stays open so the parent can try again.
    if (!result.ok) return setError(POINTS_GIVE_MESSAGES[result.reason]);
    // The new total makes the creature react, as for points given on the other phone.
    setSheetOpen(false);
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-6 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="flex w-full items-center gap-2">
        <Link
          href="/"
          aria-label="Retour aux enfants"
          className="-ml-3 flex min-h-11 min-w-11 items-center justify-center text-3xl font-extrabold"
        >
          ‹
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">{child.firstName}</h1>
        <Link
          href={`/enfants/${child.id}/historique`}
          className="-mr-3 ml-auto flex min-h-11 items-center px-3 font-bold underline underline-offset-4"
        >
          Historique
        </Link>
      </header>
      <Creature
        ref={creature}
        stage={hatching ? EGG.id : stage.id}
        species={child.species}
        color={child.color}
        accessories={worn}
        cracked={hatching || isAboutToHatch(total ?? 0, STAGES, EGG_CRACK_RATIO)}
        onTouch={() => playSound("tap")}
        interactive
        className="w-full max-w-xs"
      />
      <section aria-label="Progression" className="flex w-full flex-col gap-2">
        <p className="flex items-baseline justify-between">
          <span className="text-2xl font-extrabold">{stage.label}</span>
          <span className="text-foreground/70 text-lg font-bold" data-testid="total">
            {total} pts
          </span>
        </p>
        <ProgressGauge
          ratio={ratio}
          color={palette?.body ?? "currentColor"}
          label={next ? `Progression vers ${next.label}` : "Progression"}
          valueText={remaining}
        />
        <p className="text-foreground/70">{remaining}</p>
      </section>
      <Wardrobe
        childName={child.firstName}
        total={total ?? 0}
        worn={worn}
        onToggle={(id) => void toggle(id)}
        error={wardrobeError}
      />
      <button
        type="button"
        onClick={openSheet}
        className="bg-foreground text-background mt-auto min-h-14 w-full rounded-2xl text-lg font-extrabold active:scale-[0.98]"
      >
        Donner des points
      </button>
      <GivePointsSheet
        open={sheetOpen}
        busy={sending}
        error={error}
        onClose={() => setSheetOpen(false)}
        onGive={(categoryId) => void give(categoryId)}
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
