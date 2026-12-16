import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { isFamilyCode, normalizeFamilyCode } from "@/domain/family";
import { fail, ok, parse, request, type DataFailure, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/** The signed-in parent's family: create it, join it with a code, read it back. */

export type Family = { id: string; code: string; parentCount: number };

/** What can go wrong, in terms the screen can explain. */
export type FamilyFailure =
  "invalid-code" | "not-found" | "full" | "already-in-family" | "too-many-attempts" | DataFailure;

type DataClient = Pick<SupabaseClient, "from" | "rpc">;

export type FamilyRepository = {
  /** The caller's family, or null when they have none yet. */
  loadMyFamily(): Promise<Result<Family | null, FamilyFailure>>;
  createFamily(): Promise<Result<Family, FamilyFailure>>;
  joinFamily(code: string): Promise<Result<Family, FamilyFailure>>;
};

// Row level security only returns the caller's own family, with its members.
const familyRowSchema = z
  .object({
    id: z.uuid(),
    code: z.string().refine(isFamilyCode),
    family_members: z.array(z.object({ count: z.number().int().min(0) })),
  })
  .transform((row): Family => ({
    id: row.id,
    code: row.code,
    parentCount: row.family_members[0]?.count ?? 0,
  }));

// What create_family and join_family return: the family, or no family for an unknown code.
const joinedFamilySchema = z.object({ id: z.uuid() });

/** The messages create_family and join_family raise (supabase/migrations). */
export const FAMILY_RAISED = {
  family_full: "full",
  already_in_family: "already-in-family",
  too_many_attempts: "too-many-attempts",
} as const satisfies Record<string, FamilyFailure>;

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createFamilyRepository(client: () => DataClient): FamilyRepository {
  function loadMyFamily(): Promise<Result<Family | null, FamilyFailure>> {
    return request(
      () => client().from("families").select("id, code, family_members(count)").maybeSingle(),
      (data): Result<Family | null> => (data === null ? ok(null) : parse(familyRowSchema, data)),
    );
  }

  /** Runs a family function, then reads the family back to count its parents. */
  async function callThenLoad(
    fn: "create_family" | "join_family",
    args?: Record<string, string>,
  ): Promise<Result<Family, FamilyFailure>> {
    const called = await request(
      () => client().rpc(fn, args),
      // Since US-29, join_family answers an unknown code with no family instead of raising, so the
      // database keeps count of the failed attempt.
      (data): Result<null, FamilyFailure> =>
        joinedFamilySchema.safeParse(data).success ? ok(null) : fail("not-found"),
      FAMILY_RAISED,
    );
    if (!called.ok) return called;
    const family = await loadMyFamily();
    if (!family.ok) return family;
    return family.value ? ok(family.value) : fail("unknown");
  }

  async function joinFamily(code: string): Promise<Result<Family, FamilyFailure>> {
    if (!isFamilyCode(code)) return fail("invalid-code");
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
