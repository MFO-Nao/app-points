import { describe, expect, it } from "vitest";
import { ACCESSORIES, STAGES } from "@/config/game";
import { giftGauge } from "./giftGauge";

const stages = [{ threshold: 0 }, { threshold: 10 }, { threshold: 50 }, { threshold: 100 }];
const gifts = [
  { threshold: 5 },
  { threshold: 40 },
  { threshold: 20 },
  { threshold: 50 },
  { threshold: 130 },
  { threshold: 160 },
];

describe("giftGauge", () => {
  it("puts no gift on the egg's gauge, which leads to hatching", () => {
    expect(giftGauge(4, stages, gifts)).toEqual({ ratio: 0.4, gifts: [], pointsToGift: null });
  });

  it("puts the gifts of the stage at their place, the earned, the next and those coming", () => {
    expect(giftGauge(20, stages, gifts)).toEqual({
      ratio: 0.25,
      gifts: [
        { threshold: 20, at: 0.25, state: "earned" },
        { threshold: 40, at: 0.75, state: "next" },
        { threshold: 50, at: 1, state: "coming" },
      ],
      pointsToGift: 20,
    });
  });

  it("has no gift on a stage without accessory, and none left once all are earned", () => {
    const gauge = giftGauge(50, stages, gifts);
    expect(gauge.gifts).toEqual([]);
    expect(giftGauge(60, stages, [{ threshold: 55 }]).pointsToGift).toBeNull();
    expect(giftGauge(60, stages, [{ threshold: 55 }]).gifts).toEqual([
      { threshold: 55, at: 0.1, state: "earned" },
    ]);
  });

  it("leads the final stage to its last gift, then is full", () => {
    expect(giftGauge(115, stages, gifts)).toEqual({
      ratio: 0.25,
      gifts: [
        { threshold: 130, at: 0.5, state: "next" },
        { threshold: 160, at: 1, state: "coming" },
      ],
      pointsToGift: 15,
    });
    expect(giftGauge(500, stages, gifts)).toMatchObject({ ratio: 1, pointsToGift: null });
    expect(giftGauge(500, stages, gifts).gifts.map(({ state }) => state)).toEqual([
      "earned",
      "earned",
    ]);
  });

  it("is full at the final stage when it has no gift at all", () => {
    expect(giftGauge(100, stages, [])).toEqual({ ratio: 1, gifts: [], pointsToGift: null });
  });

  it("shows every accessory of the game once, at the stage where it is earned", () => {
    const seen = STAGES.slice(1).flatMap((stage) =>
      giftGauge(stage.threshold, STAGES, ACCESSORIES).gifts.map(({ threshold }) => threshold),
    );
    expect(seen.sort((a, b) => a - b)).toEqual(
      ACCESSORIES.map(({ threshold }) => threshold)
        .filter((threshold) => threshold > STAGES[1].threshold)
        .sort((a, b) => a - b),
    );
  });

  it("rejects a total that is not whole points", () => {
    expect(() => giftGauge(-1, stages, gifts)).toThrow(RangeError);
  });
});
