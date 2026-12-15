import { describe, expect, it, vi } from "vitest";
import { createChildrenRepository } from "./childrenRepository";

const LEA = {
  id: "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
  first_name: "Léa",
  color: "lavender",
  species: "fawn",
  accessories: ["bow", "crown-of-the-old-game", "beanie"],
};
const TOM = {
  id: "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e",
  first_name: "Tom",
  color: "sun",
  species: "feline",
};
const NEW_LEA = { firstName: "Léa", species: "fawn", color: "mint" } as const;

type Response = { data: unknown; error: { message: string } | null; status: number };

const ok = (data: unknown, status = 200): Response => ({ data, error: null, status });
const failed = (status: number): Response => ({ data: null, error: { message: "boom" }, status });

/** A chainable fake of the few PostgREST builder calls the repository makes. */
function fakeClient(response: Response | Error) {
  const answer = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  const builder = {
    select: vi.fn(() => builder),
    order: vi.fn(answer),
    insert: vi.fn(() => builder),
    update: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    then: (resolve: (value: Response) => unknown, reject: (error: unknown) => unknown) =>
      answer().then(resolve, reject),
    single: vi.fn(answer),
  };
  const client = { from: vi.fn(() => builder) };
  return { client, builder, repository: createChildrenRepository(() => client as never) };
}

describe("childrenRepository.listChildren", () => {
  it("lists the family's children, oldest first", async () => {
    const { client, builder, repository } = fakeClient(ok([LEA, TOM]));
    expect(await repository.listChildren()).toEqual({
      ok: true,
      value: [
        // Accessories the game does not have are left aside; a row without any wears nothing.
        {
          id: LEA.id,
          firstName: "Léa",
          color: "lavender",
          species: "fawn",
          accessories: ["bow", "beanie"],
        },
        { id: TOM.id, firstName: "Tom", color: "sun", species: "feline", accessories: [] },
      ],
    });
    expect(client.from).toHaveBeenCalledWith("children");
    expect(builder.select).toHaveBeenCalledWith("id, first_name, color, species, accessories");
    expect(builder.order).toHaveBeenCalledWith("created_at", { ascending: true });
  });

  it("refuses a child whose color is not a palette of the game", async () => {
    const { repository } = fakeClient(ok([{ ...LEA, color: "black" }]));
    expect(await repository.listChildren()).toEqual({ ok: false, reason: "unknown" });
  });

  it("refuses a child whose species is missing or not one of the game", async () => {
    for (const species of [undefined, "unicorn"]) {
      const { repository } = fakeClient(ok([{ ...LEA, species }]));
      expect(await repository.listChildren()).toEqual({ ok: false, reason: "unknown" });
    }
  });

  it("tells a network failure from a server error", async () => {
    expect(await fakeClient(failed(0)).repository.listChildren()).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(failed(500)).repository.listChildren()).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeClient(new TypeError("offline")).repository.listChildren()).toEqual({
      ok: false,
      reason: "network",
    });
  });
});

describe("childrenRepository.addChild", () => {
  it("adds the child with a normalized first name, without sending a family", async () => {
    // A new child wears nothing yet.
    const { builder, repository } = fakeClient(ok({ ...LEA, accessories: [] }, 201));
    expect(
      await repository.addChild({ ...NEW_LEA, firstName: "  Léa ", color: "lavender" }),
    ).toEqual({
      ok: true,
      value: { id: LEA.id, firstName: "Léa", color: "lavender", species: "fawn", accessories: [] },
    });
    expect(builder.insert).toHaveBeenCalledWith({
      first_name: "Léa",
      color: "lavender",
      species: "fawn",
    });
  });

  it("refuses a bad first name, egg or color without calling Supabase", async () => {
    const { client, repository } = fakeClient(ok(LEA, 201));
    expect(await repository.addChild({ ...NEW_LEA, firstName: "  " })).toEqual({
      ok: false,
      reason: "invalid-first-name",
    });
    expect(await repository.addChild({ ...NEW_LEA, species: "unicorn" as never })).toEqual({
      ok: false,
      reason: "invalid-species",
    });
    expect(await repository.addChild({ ...NEW_LEA, color: "black" as never })).toEqual({
      ok: false,
      reason: "invalid-color",
    });
    expect(client.from).not.toHaveBeenCalled();
  });

  it("explains failures", async () => {
    expect(await fakeClient(failed(403)).repository.addChild(NEW_LEA)).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(
      await fakeClient({
        data: null,
        error: { message: "too_many_children" },
        status: 400,
      }).repository.addChild(NEW_LEA),
    ).toEqual({ ok: false, reason: "too-many-children" });
    expect(await fakeClient(new TypeError("offline")).repository.addChild(NEW_LEA)).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(ok({ id: "nope" }, 201)).repository.addChild(NEW_LEA)).toEqual({
      ok: false,
      reason: "unknown",
    });
  });
});

describe("childrenRepository.setAccessories", () => {
  it("saves the outfit of a child", async () => {
    const { client, builder, repository } = fakeClient(ok([{ id: LEA.id }]));
    expect(await repository.setAccessories(LEA.id, ["bow", "glasses"])).toEqual({
      ok: true,
      value: undefined,
    });
    expect(client.from).toHaveBeenCalledWith("children");
    expect(builder.update).toHaveBeenCalledWith({ accessories: ["bow", "glasses"] });
    expect(builder.eq).toHaveBeenCalledWith("id", LEA.id);
  });

  it("fails when no child was updated, and tells a network failure from a server error", async () => {
    expect(await fakeClient(ok([])).repository.setAccessories(LEA.id, [])).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeClient(ok(null)).repository.setAccessories(LEA.id, [])).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(await fakeClient(failed(0)).repository.setAccessories(LEA.id, [])).toEqual({
      ok: false,
      reason: "network",
    });
    expect(await fakeClient(failed(500)).repository.setAccessories(LEA.id, [])).toEqual({
      ok: false,
      reason: "unknown",
    });
    expect(
      await fakeClient(new TypeError("offline")).repository.setAccessories(LEA.id, []),
    ).toEqual({ ok: false, reason: "network" });
  });
});
