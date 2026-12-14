import { describe, expect, it } from "vitest";
import { toggleAccessory, wardrobeSlots, wornAccessories } from "./wardrobe";

const BOW = { id: "bow", threshold: 60, slot: "forehead" };
const BEANIE = { id: "beanie", threshold: 100, slot: "head" };
const FLOWER = { id: "flower", threshold: 280, slot: "forehead" };
const CROWN = { id: "crown", threshold: 680, slot: "head" };
const ACCESSORIES = [BOW, BEANIE, FLOWER, CROWN];

describe("wornAccessories", () => {
  it("wears the chosen accessories that are unlocked, in the accessories' order", () => {
    expect(wornAccessories(["beanie", "bow"], 100, ACCESSORIES)).toEqual([BOW, BEANIE]);
    expect(wornAccessories([], 1000, ACCESSORIES)).toEqual([]);
  });

  it("does not wear a chosen accessory that is locked (again)", () => {
    expect(wornAccessories(["bow", "crown"], 90, ACCESSORIES)).toEqual([BOW]);
    expect(wornAccessories(["bow"], 50, ACCESSORIES)).toEqual([]);
  });

  it("wears the last one chosen of a slot, in outfits saved before slots existed", () => {
    expect(wornAccessories(["bow", "beanie", "flower"], 1000, ACCESSORIES)).toEqual([
      BEANIE,
      FLOWER,
    ]);
    expect(wornAccessories(["flower", "bow"], 1000, ACCESSORIES)).toEqual([BOW]);
  });

  it("ignores ids the game does not have", () => {
    expect(wornAccessories(["cape"], 1000, ACCESSORIES)).toEqual([]);
  });
});

describe("toggleAccessory", () => {
  it("puts an accessory on, then takes it off", () => {
    expect(toggleAccessory([], "bow", ACCESSORIES)).toEqual(["bow"]);
    expect(toggleAccessory(["bow"], "bow", ACCESSORIES)).toEqual([]);
  });

  it("replaces the other accessory of the same slot, and keeps the rest", () => {
    expect(toggleAccessory(["bow", "beanie"], "crown", ACCESSORIES)).toEqual(["bow", "crown"]);
    expect(toggleAccessory(["crown"], "beanie", ACCESSORIES)).toEqual(["beanie"]);
    expect(toggleAccessory(["beanie"], "bow", ACCESSORIES)).toEqual(["beanie", "bow"]);
  });

  it("puts on the one that was not worn, in outfits saved before slots existed", () => {
    expect(toggleAccessory(["bow", "flower"], "bow", ACCESSORIES)).toEqual(["bow"]);
    expect(toggleAccessory(["bow", "flower"], "flower", ACCESSORIES)).toEqual([]);
  });

  it("drops ids the game does not have, and ignores a tap on one", () => {
    expect(toggleAccessory(["cape", "bow"], "beanie", ACCESSORIES)).toEqual(["bow", "beanie"]);
    expect(toggleAccessory(["cape", "bow"], "cape", ACCESSORIES)).toEqual(["bow"]);
  });
});

describe("wardrobeSlots", () => {
  const HEAD = { id: "head" };
  const NECK = { id: "neck" };
  const FOREHEAD = { id: "forehead" };
  const SLOTS = [HEAD, NECK, FOREHEAD];

  it("shows only what is unlocked, slot by slot, without the empty slots", () => {
    expect(wardrobeSlots(59, SLOTS, ACCESSORIES)).toEqual([]);
    expect(wardrobeSlots(60, SLOTS, ACCESSORIES)).toEqual([{ slot: FOREHEAD, accessories: [BOW] }]);
    expect(wardrobeSlots(680, SLOTS, ACCESSORIES)).toEqual([
      { slot: HEAD, accessories: [BEANIE, CROWN] },
      { slot: FOREHEAD, accessories: [BOW, FLOWER] },
    ]);
  });
});
