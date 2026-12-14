import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "./supabaseClient";

/** What a parent can erase for good. Each call can be sent again if its answer was lost. */

export type EraseFailure = "network" | "unknown";

export type EraseResult = { ok: true } | { ok: false; reason: EraseFailure };

type DataClient = Pick<SupabaseClient, "rpc">;

export type AccountRepository = {
  /** Deletes every child of the family with their points; the account and the family stay. */
  resetFamily(): Promise<EraseResult>;
  /** Deletes the parent's own account, and the family too when no other parent is left. */
  deleteAccount(): Promise<EraseResult>;
};

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createAccountRepository(client: () => DataClient): AccountRepository {
  async function erase(fn: "reset_family" | "delete_account"): Promise<EraseResult> {
    try {
      const { error, status } = await client().rpc(fn);
      if (!error) return { ok: true };
      // postgrest-js answers status 0 when the request never reached the server.
      return { ok: false, reason: status === 0 ? "network" : "unknown" };
    } catch {
      return { ok: false, reason: "network" };
    }
  }

  return {
    resetFamily: () => erase("reset_family"),
    deleteAccount: () => erase("delete_account"),
  };
}

/** Shared repository for the app. */
export const accountRepository = createAccountRepository(getSupabase);
