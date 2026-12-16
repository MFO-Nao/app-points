import { describe, expect, it, vi } from "vitest";
import { ACCESSORIES, PALETTES, SPECIES, type AccessoryId } from "@/config/game";
import type { Child } from "@/data/childrenRepository";
import { fail, ok, type Result } from "@/data/result";
import { deferred, settle } from "@/features/sync/testing";
import { createChildrenStore } from "./childrenStore";

const [BOW, HAT] = ACCESSORIES.map((accessory) => accessory.id);

const child = (id: string, accessories: AccessoryId[] = []): Child => ({
  id,
  firstName: id,
  species: SPECIES[0].id,
  color: PALETTES[0].id,
  accessories,
});

const LEA = child("lea");
const TOM = child("tom");

function setup() {
  const reads: ReturnType<typeof deferred<Result<Child[]>>>[] = [];
  const saves: ReturnType<typeof deferred<Result<void>>>[] = [];
  const repository = {
    listChildren: vi.fn(() => {
      const answer = deferred<Result<Child[]>>();
      reads.push(answer);
      return answer.promise;
    }),
    setAccessories: vi.fn(() => {
      const answer = deferred<Result<void>>();
      saves.push(answer);
      return answer.promise;
    }),
  };
  const store = createChildrenStore(repository);
  return { store, repository, reads, saves };
}

describe("childrenStore", () => {
  it("loads the list, and tells the listeners", async () => {
    const { store, reads } = setup();
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    expect(store.getState()).toEqual({ status: "loading" });
    const loaded = store.load(false);
    await settle();
    reads[0].resolve(ok([LEA]));
    expect(await loaded).toBe(true);
    expect(store.getState()).toEqual({ status: "ready", children: [LEA] });
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  it("shows a failed first read, but keeps the list on screen when a background read fails", async () => {
    const { store, reads } = setup();
    const first = store.load(false);
    await settle();
    reads[0].resolve(fail("network"));
    expect(await first).toBe(false);
    expect(store.getState()).toEqual({ status: "failed", reason: "network" });

    store.reload();
    expect(store.getState()).toEqual({ status: "loading" });
    await settle();
    reads[1].resolve(ok([LEA]));
    await settle();
    const background = store.refresh();
    await settle();
    reads[2].resolve(fail("unknown"));
    expect(await background).toBe(false);
    expect(store.getState()).toEqual({ status: "ready", children: [LEA] });
  });

  it("shows only the latest read: those waiting for an older one get its result", async () => {
    const { store, reads } = setup();
    const older = store.load(false);
    await settle();
    const newer = store.refresh();
    await settle();
    reads[0].resolve(ok([LEA]));
    await settle();
    expect(store.getState()).toEqual({ status: "loading" });
    reads[1].resolve(ok([LEA, TOM]));
    expect(await older).toBe(true);
    expect(await newer).toBe(true);
    expect(store.getState()).toEqual({ status: "ready", children: [LEA, TOM] });
  });

  it("reads again when the list changed here while a read was on its way", async () => {
    const { store, reads } = setup();
    const first = store.load(false);
    await settle();
    reads[0].resolve(ok([LEA]));
    await first;
    const again = store.refresh();
    await settle();
    // Added here while the read is on its way: its answer may not have the new child.
    store.added(TOM);
    reads[1].resolve(ok([LEA]));
    await settle();
    expect(reads).toHaveLength(3);
    reads[2].resolve(ok([LEA, TOM]));
    expect(await again).toBe(true);
    expect(store.getState()).toEqual({ status: "ready", children: [LEA, TOM] });
  });

  it("adds a child to a loaded list, or reads them all when there is none", async () => {
    const { store, reads } = setup();
    store.added(TOM);
    expect(store.getState()).toEqual({ status: "loading" });
    await settle();
    reads[0].resolve(ok([LEA, TOM]));
    await settle();
    expect(store.getState()).toEqual({ status: "ready", children: [LEA, TOM] });
  });

  it("saves the outfits in the order of the taps, and reads only once they are saved", async () => {
    const { store, reads, saves, repository } = setup();
    void store.load(false);
    await settle();
    reads[0].resolve(ok([LEA, TOM]));
    await settle();

    const first = store.dress("lea", [BOW]);
    const second = store.dress("lea", [HAT]);
    expect(store.getState()).toEqual({
      status: "ready",
      children: [child("lea", [HAT]), TOM],
    });
    await settle();
    // The second waits for the first.
    expect(repository.setAccessories).toHaveBeenCalledTimes(1);
    const read = store.refresh();
    await settle();
    saves[0].resolve(ok(undefined));
    await settle();
    expect(repository.setAccessories).toHaveBeenLastCalledWith("lea", [HAT]);
    expect(reads).toHaveLength(1);
    saves[1].resolve(ok(undefined));
    await settle();
    // Saved: now the read goes.
    expect(reads).toHaveLength(2);
    reads[1].resolve(ok([child("lea", [HAT]), TOM]));
    expect(await read).toBe(true);
    expect(await first).toEqual(ok(undefined));
    expect(await second).toEqual(ok(undefined));
  });

  it("puts the outfit back when it is not saved, unless another tap changed it since", async () => {
    const { store, reads, saves } = setup();
    void store.load(false);
    await settle();
    reads[0].resolve(ok([LEA, TOM]));
    await settle();

    const lost = store.dress("lea", [BOW]);
    await settle();
    saves[0].resolve(fail("network"));
    expect(await lost).toEqual(fail("network"));
    expect(store.getState()).toEqual({ status: "ready", children: [LEA, TOM] });

    const replaced = store.dress("tom", [BOW]);
    void store.dress("tom", [HAT]);
    await settle();
    saves[1].resolve(fail("network"));
    await replaced;
    expect(store.getState()).toEqual({ status: "ready", children: [LEA, child("tom", [HAT])] });
  });

  it("waits for a save tapped while it waited, and gives way to a newer read", async () => {
    const { store, reads, saves } = setup();
    void store.load(false);
    await settle();
    reads[0].resolve(ok([LEA]));
    await settle();

    void store.dress("lea", [BOW]);
    const older = store.refresh();
    await settle();
    // Tapped while the read waits for the first save: it waits for this one too.
    void store.dress("lea", [HAT]);
    const newer = store.refresh();
    saves[0].resolve(ok(undefined));
    await settle();
    saves[1].resolve(ok(undefined));
    await settle();
    // Only the newer read went.
    expect(reads).toHaveLength(2);
    reads[1].resolve(ok([child("lea", [HAT])]));
    expect(await older).toBe(true);
    expect(await newer).toBe(true);
  });

  it("dresses no one before the list is read", async () => {
    const { store, saves } = setup();
    const dressed = store.dress("lea", [BOW]);
    await settle();
    saves[0].resolve(fail("unknown"));
    expect(await dressed).toEqual(fail("unknown"));
    expect(store.getState()).toEqual({ status: "loading" });
  });
});
