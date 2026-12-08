import { PALETTES, STAGES, type PaletteId, type StageId } from "@/config/game";
import CreatureBody from "./CreatureBody";
import Egg from "./Egg";

/** Drawing size of each stage, relative to the adult. Part of the creature's look, not a game value. */
const STAGE_SCALE: Record<StageId, number> = {
  egg: 0.85,
  baby: 0.62,
  small: 0.76,
  big: 0.9,
  adult: 1.02,
};

const SHADOW = "#888780";

type CreatureProps = {
  stage: StageId;
  color: PaletteId;
  className?: string;
};

/** The child's creature, drawn in SVG at a given stage and in a given color. */
export default function Creature({ stage, color, className }: CreatureProps) {
  const palette = PALETTES.find((candidate) => candidate.id === color);
  const stageIndex = STAGES.findIndex((candidate) => candidate.id === stage);
  if (!palette) throw new Error(`Unknown creature color: ${color}`);
  if (stageIndex === -1) throw new Error(`Unknown creature stage: ${stage}`);
  const stageLabel = STAGES[stageIndex].label;
  const scale = STAGE_SCALE[stage];
  const reached = (minimum: StageId) =>
    stageIndex >= STAGES.findIndex((candidate) => candidate.id === minimum);

  return (
    <svg
      viewBox="0 0 280 260"
      role="img"
      aria-label={`Créature ${palette.label.toLowerCase()}, stade ${stageLabel.toLowerCase()}`}
      data-stage={stage}
      data-color={color}
      className={className}
    >
      <ellipse
        data-part="shadow"
        cx="140"
        cy="228"
        rx={Math.round(48 * scale)}
        ry="6"
        fill={SHADOW}
        opacity="0.2"
      />
      <g transform={`translate(140 226) scale(${scale})`}>
        {stage === "egg" ? (
          <Egg palette={palette} />
        ) : (
          <CreatureBody
            palette={palette}
            hasEarsAndArms={reached("small")}
            hasTailAndSpots={reached("big")}
            hasWings={reached("adult")}
          />
        )}
      </g>
    </svg>
  );
}
