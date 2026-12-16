import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import {
  ACCESSORIES,
  PALETTES,
  SPECIES,
  type AccessoryId,
  type PaletteId,
  type SpeciesId,
} from "@/config/game";
import { isFirstName, normalizeFirstName } from "@/domain/child";
import { fail, ok, parse, request, type DataFailure, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/** The children of the signed-in parent's family: list them, add one, dress them. */

/** What is chosen when a child is added, for good: their name, their egg and its color. */
export type NewChild = { firstName: string; species: SpeciesId; color: PaletteId };

/** `accessories`: those the child chose to wear (worn only once unlocked, see src/domain/wardrobe). */
export type Child = NewChild & { id: string; accessories: AccessoryId[] };

/** Why a child could not be added, in terms the screen can explain. */
export type NewChildFailure =
  "invalid-first-name" | "invalid-species" | "invalid-color" | "too-many-children" | DataFailure;

type DataClient = Pick<SupabaseClient, "from">;

export type ChildrenRepository = {
  /** The family's children, oldest first. */
  listChildren(): Promise<Result<Child[]>>;
  addChild(child: NewChild): Promise<Result<Child, NewChildFailure>>;
  /** Saves the accessories a child chose to wear. */
  setAccessories(childId: string, accessories: AccessoryId[]): Promise<Result<void>>;
};

const PALETTE_IDS = PALETTES.map((palette) => palette.id) as [PaletteId, ...PaletteId[]];
const SPECIES_IDS = SPECIES.map((species) => species.id) as [SpeciesId, ...SpeciesId[]];
const ACCESSORY_IDS: readonly string[] = ACCESSORIES.map((accessory) => accessory.id);
const isAccessoryId = (id: string): id is AccessoryId => ACCESSORY_IDS.includes(id);

// Row level security only returns the children of the caller's family.
const childRowSchema = z
  .object({
    id: z.uuid(),
    first_name: z.string().refine(isFirstName),
    color: z.enum(PALETTE_IDS),
    species: z.enum(SPECIES_IDS),
    // Accessories this version of the game does not have are left aside.
    accessories: z.array(z.string()).default([]),
  })
  .transform((row): Child => ({
    id: row.id,
    firstName: row.first_name,
    color: row.color,
    species: row.species,
    accessories: row.accessories.filter(isAccessoryId),
  }));

const COLUMNS = "id, first_name, color, species, accessories";

/** The message the database raises beyond its technical limit per family (US-29). */
export const CHILDREN_RAISED = {
  too_many_children: "too-many-children",
} as const satisfies Record<string, NewChildFailure>;

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createChildrenRepository(client: () => DataClient): ChildrenRepository {
  function listChildren(): Promise<Result<Child[]>> {
    return request(
      () => client().from("children").select(COLUMNS).order("created_at", { ascending: true }),
      (data) => parse(z.array(childRowSchema), data),
    );
  }

  async function addChild({
    firstName,
    species,
    color,
  }: NewChild): Promise<Result<Child, NewChildFailure>> {
    if (!isFirstName(firstName)) return fail("invalid-first-name");
    if (!SPECIES_IDS.includes(species)) return fail("invalid-species");
    if (!PALETTE_IDS.includes(color)) return fail("invalid-color");
    // The family is filled in by the database from the signed-in parent.
    return request(
      () =>
        client()
          .from("children")
          .insert({ first_name: normalizeFirstName(firstName), color, species })
          .select(COLUMNS)
          .single(),
      (data) => parse(childRowSchema, data),
      CHILDREN_RAISED,
    );
  }

  function setAccessories(childId: string, accessories: AccessoryId[]): Promise<Result<void>> {
    return request(
      () =>
        client()
          .from("children")
          .update({ accessories: accessories.filter(isAccessoryId) })
          .eq("id", childId)
          .select("id"),
      // Row level security hides other families' children: nothing updated is a failure.
      (data): Result<void> => (data?.length === 1 ? ok(undefined) : fail("unknown")),
    );
  }

  return { listChildren, addChild, setAccessories };
}

/** Shared repository for the app. */
export const childrenRepository = createChildrenRepository(getSupabase);
