import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { PALETTES, type PaletteId } from "@/config/game";
import { isFirstName, normalizeFirstName } from "@/domain/child";
import { getSupabase } from "./supabaseClient";

/** The children of the signed-in parent's family: list them, add one. */

export type Child = { id: string; firstName: string; color: PaletteId };

/** What can go wrong, in terms the screen can explain. */
export type ChildrenFailure = "invalid-first-name" | "invalid-color" | "network" | "unknown";

export type ChildrenResult<T> = { ok: true; value: T } | { ok: false; reason: ChildrenFailure };

type DataClient = Pick<SupabaseClient, "from">;

export type ChildrenRepository = {
  /** The family's children, oldest first. */
  listChildren(): Promise<ChildrenResult<Child[]>>;
  addChild(firstName: string, color: PaletteId): Promise<ChildrenResult<Child>>;
};

const PALETTE_IDS = PALETTES.map((palette) => palette.id) as [PaletteId, ...PaletteId[]];

// Row level security only returns the children of the caller's family.
const childRowSchema = z
  .object({ id: z.uuid(), first_name: z.string().refine(isFirstName), color: z.enum(PALETTE_IDS) })
  .transform((row): Child => ({ id: row.id, firstName: row.first_name, color: row.color }));

const COLUMNS = "id, first_name, color";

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

  async function addChild(firstName: string, color: PaletteId): Promise<ChildrenResult<Child>> {
    if (!isFirstName(firstName)) return { ok: false, reason: "invalid-first-name" };
    if (!PALETTE_IDS.includes(color)) return { ok: false, reason: "invalid-color" };
    try {
      // The family is filled in by the database from the signed-in parent.
      const { data, error, status } = await client()
        .from("children")
        .insert({ first_name: normalizeFirstName(firstName), color })
        .select(COLUMNS)
        .single();
      if (error) return { ok: false, reason: failureOf(status) };
      const row = childRowSchema.safeParse(data);
      return row.success ? { ok: true, value: row.data } : { ok: false, reason: "unknown" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  return { listChildren, addChild };
}

/** Shared repository for the app. */
export const childrenRepository = createChildrenRepository(getSupabase);
