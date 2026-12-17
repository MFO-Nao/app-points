import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { request, parse, type DataFailure, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/**
 * Whether the creatures sleep, kept in Supabase (US-41) so both phones show the night. A child has
 * no row until their creature first goes to bed. No point moves.
 */

/** A child's sleep as saved; `changedAt` is an ISO date set by the database. */
export type Sleep = { childId: string; asleep: boolean; changedAt: string };

/** Going to bed can also be refused by the database: the child is no longer in the family. */
export type SleepFailure = DataFailure | "gone";

/** Messages the database raises about sleeps, as the app tells them. */
export const SLEEPS_RAISED = { child_gone: "gone" } as const;

/** Why the sleeps may have changed: on any phone, or unknown after the connection was down. */
export type SleepsChange = "changed" | "reconnected";

type DataClient = Pick<SupabaseClient, "from" | "rpc" | "channel" | "removeChannel">;

export type SleepsRepository = {
  /** The sleeps of the family's children. */
  listSleeps(): Promise<Result<Sleep[]>>;
  /** Puts a child's creature to bed, or wakes it up. Doing it twice leaves it as asked. */
  setAsleep(childId: string, asleep: boolean): Promise<Result<Sleep, SleepFailure>>;
  /**
   * Calls `onChange` whenever a creature of the family may have gone to bed or woken up, on any
   * phone, or after a connection (re)established. Returns a function that stops watching.
   */
  watchSleeps(familyId: string, onChange: (change: SleepsChange) => void): () => void;
};

const COLUMNS = "child_id, asleep, changed_at";

const rowSchema = z
  .object({ child_id: z.uuid(), asleep: z.boolean(), changed_at: z.string().min(1) })
  .transform((row): Sleep => ({
    childId: row.child_id,
    asleep: row.asleep,
    changedAt: row.changed_at,
  }));

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createSleepsRepository(client: () => DataClient): SleepsRepository {
  function listSleeps(): Promise<Result<Sleep[]>> {
    return request(
      () => client().from("sleeps").select(COLUMNS),
      (data) => parse(z.array(rowSchema), data),
    );
  }

  function setAsleep(childId: string, asleep: boolean): Promise<Result<Sleep, SleepFailure>> {
    return request(
      () => client().rpc("set_asleep", { child: childId, asleep }).select(COLUMNS).single(),
      (data) => parse(rowSchema, data),
      SLEEPS_RAISED,
    );
  }

  function watchSleeps(familyId: string, onChange: (change: SleepsChange) => void) {
    const data = client();
    const filter = `family_id=eq.${familyId}`;
    const channel = data
      .channel(`sleeps:${familyId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "sleeps", filter }, () =>
        onChange("changed"),
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "sleeps", filter }, () =>
        onChange("changed"),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") onChange("reconnected");
      });
    return () => {
      void data.removeChannel(channel);
    };
  }

  return { listSleeps, setAsleep, watchSleeps };
}

/** Shared repository for the app. */
export const sleepsRepository = createSleepsRepository(getSupabase);
