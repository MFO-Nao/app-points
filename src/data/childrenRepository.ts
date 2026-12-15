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
import { getSupabase } from "./supabaseClient";

/** The children of the signed-in parent's family: list them, add one, dress them. */

/** What is chosen when a child is added, for good: their name, their egg and its color. */
export type NewChild = { firstName: string; species: SpeciesId; color: PaletteId };

/** `accessories`: those the child chose to wear (worn only once unlocked, see src/domain/wardrobe). */
export type Child = NewChild & { id: string; accessories: AccessoryId[] };

/** What can go wrong, in terms the screen can explain. */
export type ChildrenFailure =
  | "invalid-first-name"
  | "invalid-species"
  | "invalid-color"
  | "too-many-children"
  | "network"
  | "unknown";

export type ChildrenResult<T> = { ok: true; value: T } | { ok: false; reason: ChildrenFailure };

type DataClient = Pick<SupabaseClient, "from">;

export type ChildrenRepository = {
  /** The family's children, oldest first. */
  listChildren(): Promise<ChildrenResult<Child[]>>;
  addChild(child: NewChild): Promise<ChildrenResult<Child>>;
  /** Saves the accessories a child chose to wear. */
  setAccessories(childId: string, accessories: AccessoryId[]): Promise<ChildrenResult<void>>;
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

/** postgrest-js answers status 0 when the request never reached the server. */
function failureOf(status: number): ChildrenFailure {
  return status === 0 ? "network" : "unknown";
}

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createChildrenRepository(client: () => DataClient): ChildrenRepository {
  async function listChildren(): Promise<ChildrenResult<Child[]>> {
    try {
      const { data, error, status } = await client()
        .from("children")
        .select(COLUMNS)
        .order("created_at", { ascending: true });
      if (error) return { ok: false, reason: failureOf(status) };
      const rows = z.array(childRowSchema).safeParse(data);
      return rows.success ? { ok: true, value: rows.data } : { ok: false, reason: "unknown" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  async function addChild({ firstName, species, color }: NewChild): Promise<ChildrenResult<Child>> {
    if (!isFirstName(firstName)) return { ok: false, reason: "invalid-first-name" };
    if (!SPECIES_IDS.includes(species)) return { ok: false, reason: "invalid-species" };
    if (!PALETTE_IDS.includes(color)) return { ok: false, reason: "invalid-color" };
    try {
      // The family is filled in by the database from the signed-in parent.
      const { data, error, status } = await client()
        .from("children")
        .insert({ first_name: normalizeFirstName(firstName), color, species })
        .select(COLUMNS)
        .single();
      // The database refuses a child beyond its technical limit per family (US-29).
      if (error?.message === "too_many_children") return { ok: false, reason: "too-many-children" };
      if (error) return { ok: false, reason: failureOf(status) };
      const row = childRowSchema.safeParse(data);
      return row.success ? { ok: true, value: row.data } : { ok: false, reason: "unknown" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  async function setAccessories(
    childId: string,
    accessories: AccessoryId[],
  ): Promise<ChildrenResult<void>> {
    try {
      const { data, error, status } = await client()
        .from("children")
        .update({ accessories: accessories.filter(isAccessoryId) })
        .eq("id", childId)
        .select("id");
      if (error) return { ok: false, reason: failureOf(status) };
      // Row level security hides other families' children: nothing updated is a failure.
      return Array.isArray(data) && data.length === 1
        ? { ok: true, value: undefined }
        : { ok: false, reason: "unknown" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  return { listChildren, addChild, setAccessories };
}

/** Shared repository for the app. */
export const childrenRepository = createChildrenRepository(getSupabase);
