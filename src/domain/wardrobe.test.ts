import { describe, expect, it } from "vitest";
import { toggleAccessory, wornAccessories } from "./wardrobe";

const BOW = { id: "bow", threshold: 60, slot: null };
const BEANIE = { id: "beanie", threshold: 100, slot: "hat" };
const CROWN = { id: "crown", threshold: 680, slot: "hat" };
const ACCESSORIES = [BOW, BEANIE, CROWN];

describe("wornAccessories", () => {
  it("wears the chosen accessories that are unlocked, in the accessories' order", () => {
    expect(wornAccessories(["beanie", "bow"], 100, ACCESSORIES)).toEqual([BOW, BEANIE]);
    expect(wornAccessories([], 1000, ACCESSORIES)).toEqual([]);
  });

  it("does not wear a chosen accessory that is locked (again)", () => {
    expect(wornAccessories(["bow", "crown"], 90, ACCESSORIES)).toEqual([BOW]);
    expect(wornAccessories(["bow"], 50, ACCESSORIES)).toEqual([]);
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

  it("takes off the other accessory of the same slot, and keeps the rest", () => {
    expect(toggleAccessory(["bow", "beanie"], "crown", ACCESSORIES)).toEqual(["bow", "crown"]);
    expect(toggleAccessory(["crown"], "beanie", ACCESSORIES)).toEqual(["beanie"]);
    expect(toggleAccessory(["beanie"], "bow", ACCESSORIES)).toEqual(["beanie", "bow"]);
  });

  it("drops ids the game does not have, and ignores a tap on one", () => {
    expect(toggleAccessory(["cape", "bow"], "beanie", ACCESSORIES)).toEqual(["bow", "beanie"]);
    expect(toggleAccessory(["cape", "bow"], "cape", ACCESSORIES)).toEqual(["bow"]);
  });
});
