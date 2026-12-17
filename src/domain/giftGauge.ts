/**
 * Gifts on the gauge (US-42): the accessories still to earn during the stage reached, shown as
 * wrapped parcels on its gauge so that the child sees the next one coming. Pure functions: stages
 * and accessories come in as parameters (from src/config/game.ts in the app). Nothing is stored.
 */
import { progressFor, type StageThreshold } from "./progress";

/** An accessory, seen from the gauge: only its threshold, never what it is (a surprise). */
export type GiftThreshold = { readonly threshold: number };

/** Where a gift stands: already earned, the next one to earn, or one coming after it. */
export type GiftState = "earned" | "next" | "coming";

export type GaugeGift = {
  threshold: number;
  /** Where the parcel stands along the gauge, from 0 (its start) to 1 (its end). */
  at: number;
  state: GiftState;
};

export type GiftGauge = {
  /** How full the gauge is, from 0 to 1. */
  ratio: number;
  /** The parcels of the stage reached, by increasing threshold. Empty for the egg. */
  gifts: GaugeGift[];
  /** Points still needed for the next gift of the stage, or null when none is left. */
  pointsToGift: number | null;
};

/**
 * The gauge of the stage reached with this total, and the gifts on it. It runs from the stage's
 * threshold to the next stage's; at the final stage, to its last gift, so that it does not stay
 * full while gifts are left. The first stage (the egg) has no gift: its gauge leads to hatching.
 */
export function giftGauge(
  total: number,
  stages: readonly StageThreshold[],
  accessories: readonly GiftThreshold[],
): GiftGauge {
  const { stage, next, ratio } = progressFor(total, stages);
  if (stage === stages[0]) return { ratio, gifts: [], pointsToGift: null };

  const start = stage.threshold;
  const thresholds = accessories
    .map(({ threshold }) => threshold)
    .filter((threshold) => threshold > start && (next === null || threshold <= next.threshold))
    .sort((a, b) => a - b);
  const end = next?.threshold ?? thresholds.at(-1) ?? start;
  const along = (points: number) => (end === start ? 1 : (points - start) / (end - start));
  const coming = thresholds.find((threshold) => threshold > total) ?? null;

  return {
    ratio: Math.min(1, along(total)),
    gifts: thresholds.map((threshold) => ({
      threshold,
      at: along(threshold),
      state: threshold <= total ? "earned" : threshold === coming ? "next" : "coming",
    })),
    pointsToGift: coming === null ? null : coming - total,
  };
}
