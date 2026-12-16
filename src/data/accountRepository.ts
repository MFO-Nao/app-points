import type { SupabaseClient } from "@supabase/supabase-js";
import { ok, request, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/** What a parent can erase for good. Each call can be sent again if its answer was lost. */

type DataClient = Pick<SupabaseClient, "rpc">;

export type AccountRepository = {
  /** Deletes every child of the family with their points; the account and the family stay. */
  resetFamily(): Promise<Result<void>>;
  /** Deletes the parent's own account, and the family too when no other parent is left. */
  deleteAccount(): Promise<Result<void>>;
};

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createAccountRepository(client: () => DataClient): AccountRepository {
  function erase(fn: "reset_family" | "delete_account"): Promise<Result<void>> {
    return request(
      () => client().rpc(fn),
      () => ok(undefined),
    );
  }

  return {
    resetFamily: () => erase("reset_family"),
    deleteAccount: () => erase("delete_account"),
  };
}

/** Shared repository for the app. */
export const accountRepository = createAccountRepository(getSupabase);
