import Link from "next/link";
import Creature from "@/components/creature/Creature";
import { pointsText, shortPointsText } from "@/domain/pointsText";
import ProgressGauge from "@/components/ui/ProgressGauge";
import { theme } from "@/config/theme";
import { ACCESSORIES, EGG_CRACK_RATIO, PALETTES, STAGES } from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import { runningCountText } from "@/domain/mission";
import { giftGauge } from "@/domain/giftGauge";
import { isAboutToHatch, progressFor } from "@/domain/progress";
import { wornAccessories } from "@/domain/wardrobe";
import { POOP } from "@/features/care/poopDrawing";

type ChildCardProps = {
  child: Child;
  total: number;
  /** How many missions the child has running. */
  missions: number;
  /** The routine showing now, with its progress (« Routine : 2/4 »), or none (US-45). */
  routine?: string | null;
  /** A poop waits by the creature, to be cleaned (US-40). */
  poop?: boolean;
  /** The creature sleeps (US-41): a little moon. The home stays in day mode. */
  asleep?: boolean;
};

/** The little moon of a creature asleep. */
const MOON_ICON = (
  <svg viewBox="0 0 32 32" aria-hidden="true" className="h-6 w-6" data-testid="asleep">
    <path
      d="M20,5 C13,6 9,11 9,17 C9,23 14,28 20,28 C23,28 25,27 27,25 C20,25 15,20 15,14 C15,10 17,7 20,5Z"
      fill={theme.night.star}
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

/** The little poop of the card: a reminder, never a reproach. */
const POOP_ICON = (
  <svg viewBox="0 0 60 56" aria-hidden="true" className="h-6 w-6" data-testid="poop-waiting">
    <path
      d={POOP.path}
      fill={POOP.body}
      stroke={POOP.dark}
      strokeWidth="3"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * A child at a glance on the home page: creature in its outfit, stage, gauge to the next one, the
 * missions running, and a little poop when one waits.
 */
export default function ChildCard({
  child,
  total,
  missions,
  poop = false,
  asleep = false,
  routine = null,
}: ChildCardProps) {
  const { stage, next, pointsToNext } = progressFor(total, STAGES);
  const gauge = giftGauge(total, STAGES, ACCESSORIES);
  const palette = PALETTES.find((candidate) => candidate.id === child.color);
  const worn = wornAccessories(child.accessories, total, ACCESSORIES).map(({ id }) => id);
  const remaining = next
    ? `Encore ${shortPointsText(pointsToNext)} avant ${next.label}`
    : "Forme finale";
  const running = missions > 0 ? runningCountText(missions) : null;
  // An egg has no poop.
  const poopWaits = poop && stage.id !== "egg";
  // An egg never sleeps.
  const sleeps = asleep && stage.id !== "egg";

  return (
    <Link
      href={`/enfants/${child.id}`}
      aria-label={`${child.firstName}, ${stage.label.toLowerCase()}, ${pointsText(total)}. ${remaining}${running ? `. ${running}` : ""}${routine ? `. ${routine}` : ""}${poopWaits ? ". Un caca à nettoyer" : ""}${sleeps ? ". Dort" : ""}`}
      className="bg-surface relative flex min-h-11 flex-col items-center gap-1 rounded-3xl px-3 pt-3 pb-4 active:scale-[0.98]"
    >
      {(poopWaits || sleeps) && (
        <span className="absolute top-2 right-3 flex gap-1">
          {sleeps && MOON_ICON}
          {poopWaits && POOP_ICON}
        </span>
      )}
      <Creature
        stage={stage.id}
        species={child.species}
        color={child.color}
        accessories={worn}
        cracked={isAboutToHatch(total, STAGES, EGG_CRACK_RATIO)}
        className="w-full"
      />
      <span className="text-xl font-extrabold">{child.firstName}</span>
      <span className="text-foreground/70 text-sm">
        {stage.label} · {shortPointsText(total)}
      </span>
      <span className="mt-1 w-full" aria-hidden="true">
        <ProgressGauge
          ratio={gauge.ratio}
          color={palette?.body ?? "currentColor"}
          label={next ? `Progression vers ${next.label}` : "Progression"}
          valueText={remaining}
          trackClassName="bg-foreground/10"
          gifts={gauge.gifts}
          palette={palette}
          giftSize={22}
        />
      </span>
      <span className="text-foreground/70 text-center text-xs" data-testid="remaining">
        {remaining}
      </span>
      {running && (
        <span
          className="bg-foreground text-background mt-1 rounded-full px-3 py-0.5 text-xs font-bold"
          data-testid="missions-running"
        >
          {running}
        </span>
      )}
      {routine && (
        <span
          className="border-foreground/30 mt-1 rounded-full border-2 px-3 py-0.5 text-xs font-bold"
          data-testid="routine-progress"
        >
          {routine}
        </span>
      )}
    </Link>
  );
}
