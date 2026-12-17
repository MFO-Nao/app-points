import Link from "next/link";
import Creature from "@/components/creature/Creature";
import { pointsText, shortPointsText } from "@/components/ui/pointsText";
import ProgressGauge from "@/components/ui/ProgressGauge";
import { ACCESSORIES, EGG_CRACK_RATIO, PALETTES, STAGES } from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import { runningCountText } from "@/domain/mission";
import { isAboutToHatch, progressFor } from "@/domain/progress";
import { wornAccessories } from "@/domain/wardrobe";

type ChildCardProps = {
  child: Child;
  total: number;
  /** How many missions the child has running. */
  missions: number;
  /** A poop waits by the creature, to be cleaned (US-40). */
  poop?: boolean;
};

/** The little poop of the card: a reminder, never a reproach. */
const POOP_ICON = (
  <svg viewBox="0 0 60 56" aria-hidden="true" className="h-6 w-6" data-testid="poop-waiting">
    <path
      d="M8,50 C2,50 2,38 12,37 C8,30 16,24 22,26 C20,18 28,12 34,16 C33,8 42,6 44,14 C50,16 50,24 46,27 C54,28 56,38 50,40 C58,42 58,50 52,50Z"
      fill="#a06a43"
      stroke="#6b4226"
      strokeWidth="3"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * A child at a glance on the home page: creature in its outfit, stage, gauge to the next one, the
 * missions running, and a little poop when one waits.
 */
export default function ChildCard({ child, total, missions, poop = false }: ChildCardProps) {
  const { stage, next, pointsToNext, ratio } = progressFor(total, STAGES);
  const palette = PALETTES.find((candidate) => candidate.id === child.color);
  const worn = wornAccessories(child.accessories, total, ACCESSORIES).map(({ id }) => id);
  const remaining = next
    ? `Encore ${shortPointsText(pointsToNext)} avant ${next.label}`
    : "Forme finale";
  const running = missions > 0 ? runningCountText(missions) : null;
  // An egg has no poop.
  const poopWaits = poop && stage.id !== "egg";

  return (
    <Link
      href={`/enfants/${child.id}`}
      aria-label={`${child.firstName}, ${stage.label.toLowerCase()}, ${pointsText(total)}. ${remaining}${running ? `. ${running}` : ""}${poopWaits ? ". Un caca à nettoyer" : ""}`}
      className="relative flex min-h-11 flex-col items-center gap-1 rounded-3xl bg-white px-3 pt-3 pb-4 active:scale-[0.98]"
    >
      {poopWaits && <span className="absolute top-2 right-3">{POOP_ICON}</span>}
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
          ratio={ratio}
          color={palette?.body ?? "currentColor"}
          label={next ? `Progression vers ${next.label}` : "Progression"}
          valueText={remaining}
          trackClassName="bg-foreground/10"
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
    </Link>
  );
}
