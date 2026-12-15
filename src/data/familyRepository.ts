import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { isFamilyCode, normalizeFamilyCode } from "@/domain/family";
import { getSupabase } from "./supabaseClient";

/** The signed-in parent's family: create it, join it with a code, read it back. */

export type Family = { id: string; code: string; parentCount: number };

/** What can go wrong, in terms the screen can explain. */
export type FamilyFailure =
  | "invalid-code"
  | "not-found"
  | "full"
  | "already-in-family"
  | "too-many-attempts"
  | "network"
  | "unknown";

export type FamilyResult<T> = { ok: true; value: T } | { ok: false; reason: FamilyFailure };

type DataClient = Pick<SupabaseClient, "from" | "rpc">;

/** The error shape shared by PostgREST responses. */
type DataError = { message: string; code?: string };

export type FamilyRepository = {
  /** The caller's family, or null when they have none yet. */
  loadMyFamily(): Promise<FamilyResult<Family | null>>;
  createFamily(): Promise<FamilyResult<Family>>;
  joinFamily(code: string): Promise<FamilyResult<Family>>;
};

// Row level security only returns the caller's own family, with its members.
const familyRowSchema = z.object({
  id: z.uuid(),
  code: z.string().refine(isFamilyCode),
  family_members: z.array(z.object({ count: z.number().int().min(0) })),
});

// What create_family and join_family return: the family, or no family for an unknown code.
const joinedFamilySchema = z.object({ id: z.uuid() });

// The SQL functions raise these messages (supabase/migrations).
const FAILURES_BY_MESSAGE: Record<string, FamilyFailure> = {
  // Raised before US-29; join_family now answers an unknown code with no family.
  family_not_found: "not-found",
  family_full: "full",
  already_in_family: "already-in-family",
  too_many_attempts: "too-many-attempts",
};

function failureOf(error: DataError, status: number): FamilyFailure {
  if (FAILURES_BY_MESSAGE[error.message]) return FAILURES_BY_MESSAGE[error.message];
  // postgrest-js answers status 0 when the request never reached the server.
  if (status === 0) return "network";
  return "unknown";
}

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createFamilyRepository(client: () => DataClient): FamilyRepository {
  async function loadMyFamily(): Promise<FamilyResult<Family | null>> {
    try {
      const { data, error, status } = await client()
        .from("families")
        .select("id, code, family_members(count)")
        .maybeSingle();
      if (error) return { ok: false, reason: failureOf(error, status) };
      if (data === null) return { ok: true, value: null };
      const row = familyRowSchema.safeParse(data);
      if (!row.success) return { ok: false, reason: "unknown" };
      const parentCount = row.data.family_members[0]?.count ?? 0;
      return { ok: true, value: { id: row.data.id, code: row.data.code, parentCount } };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  /** Runs a family function, then reads the family back to count its parents. */
  async function callThenLoad(
    fn: "create_family" | "join_family",
    args?: Record<string, string>,
  ): Promise<FamilyResult<Family>> {
    try {
      const { data, error, status } = await client().rpc(fn, args);
      if (error) return { ok: false, reason: failureOf(error, status) };
      // Since US-29, join_family answers an unknown code with no family instead of raising, so the
      // database keeps count of the failed attempt.
      if (!joinedFamilySchema.safeParse(data).success) return { ok: false, reason: "not-found" };
    } catch {
      return { ok: false, reason: "network" };
    }
    const family = await loadMyFamily();
    if (!family.ok) return family;
    return family.value ? { ok: true, value: family.value } : { ok: false, reason: "unknown" };
  }

  async function joinFamily(code: string): Promise<FamilyResult<Family>> {
    if (!isFamilyCode(code)) return { ok: false, reason: "invalid-code" };
    return callThenLoad("join_family", { family_code: normalizeFamilyCode(code) });
  }

  return {
    loadMyFamily,
    createFamily: () => callThenLoad("create_family"),
    joinFamily,
  };
}

/** Shared repository for the app. */
export const familyRepository = createFamilyRepository(getSupabase);
