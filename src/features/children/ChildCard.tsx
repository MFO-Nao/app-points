import Link from "next/link";
import Creature from "@/components/creature/Creature";
import { pointsText, shortPointsText } from "@/components/ui/pointsText";
import ProgressGauge from "@/components/ui/ProgressGauge";
import { ACCESSORIES, EGG_CRACK_RATIO, PALETTES, STAGES } from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import { isAboutToHatch, progressFor } from "@/domain/progress";
import { wornAccessories } from "@/domain/wardrobe";

/** A child at a glance on the home page: creature in its outfit, stage, gauge to the next one. */
export default function ChildCard({ child, total }: { child: Child; total: number }) {
  const { stage, next, pointsToNext, ratio } = progressFor(total, STAGES);
  const palette = PALETTES.find((candidate) => candidate.id === child.color);
  const worn = wornAccessories(child.accessories, total, ACCESSORIES).map(({ id }) => id);
  const remaining = next
    ? `Encore ${shortPointsText(pointsToNext)} avant ${next.label}`
    : "Forme finale";

  return (
    <Link
      href={`/enfants/${child.id}`}
      aria-label={`${child.firstName}, ${stage.label.toLowerCase()}, ${pointsText(total)}. ${remaining}`}
      className="flex min-h-11 flex-col items-center gap-1 rounded-3xl bg-white px-3 pt-3 pb-4 active:scale-[0.98]"
    >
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
    </Link>
  );
}
