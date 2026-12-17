import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { CARE_POINTS, MEAL_FULL_MINUTES } from "@/config/game";
import { request, parse, type DataFailure, type Result } from "./result";
import { getSupabase } from "./supabaseClient";

/**
 * The meals the children give their creatures, kept in Supabase (US-39). A meal gives no points: it
 * only keeps the creature full for a while, then brings a poop to clean (US-40). The database sets the family, the parent and the time.
 */

/**
 * A meal as saved; `eatenAt` is an ISO date set by the database, and `cleanedAt` when its poop was
 * cleaned (US-40), null until then.
 */
export type Meal = { id: string; childId: string; eatenAt: string; cleanedAt: string | null };

/**
 * Feeding can also be refused by the database: the creature is still full (the other phone fed it
 * first), or the child is no longer in the family.
 */
export type FeedFailure = DataFailure | "full" | "gone";

const FEED_RAISED = { still_full: "full", child_gone: "gone" } as const;

/**
 * Cleaning can also be refused by the database: the poop was already cleaned (on the other phone),
 * or its meal is gone with its child.
 */
export type CleanFailure = DataFailure | "cleaned" | "gone";

const CLEAN_RAISED = { poop_cleaned: "cleaned", meal_gone: "gone" } as const;

/** Messages the database raises about meals, as the app tells them. */
export const MEALS_RAISED = { ...FEED_RAISED, ...CLEAN_RAISED } as const;

/** Why the meals may have changed: on any phone, or unknown after the connection was down. */
export type MealsChange = "changed" | "reconnected";

/** How many meals a read returns at most: only the latest ones matter. */
const READ_LIMIT = 100;

type DataClient = Pick<SupabaseClient, "from" | "rpc" | "channel" | "removeChannel">;

export type MealsRepository = {
  /** The family's latest meals, the latest first. */
  listMeals(): Promise<Result<Meal[]>>;
  /** Feeds a child's creature now, on the database's clock, unless it is still full. */
  feed(childId: string): Promise<Result<Meal, FeedFailure>>;
  /** Cleans the poop of a meal, once. No point moves. */
  cleanPoop(mealId: string): Promise<Result<Meal, CleanFailure>>;
  /**
   * Calls `onChange` whenever the family's meals may have changed (given or cleaned), on any phone, or after a
   * connection (re)established. Returns a function that stops watching.
   */
  watchMeals(familyId: string, onChange: (change: MealsChange) => void): () => void;
};

const COLUMNS = "id, child_id, eaten_at, cleaned_at";

const rowSchema = z
  .object({
    id: z.uuid(),
    child_id: z.uuid(),
    eaten_at: z.string().min(1),
    cleaned_at: z.string().min(1).nullable(),
  })
  .transform((row): Meal => ({
    id: row.id,
    childId: row.child_id,
    eatenAt: row.eaten_at,
    cleanedAt: row.cleaned_at,
  }));

/** `client` is resolved on first use, so nothing touches Supabase during server rendering. */
export function createMealsRepository(client: () => DataClient): MealsRepository {
  function listMeals(): Promise<Result<Meal[]>> {
    return request(
      () =>
        client()
          .from("meals")
          .select(COLUMNS)
          .order("eaten_at", { ascending: false })
          .limit(READ_LIMIT),
      (data) => parse(z.array(rowSchema), data),
    );
  }

  function feed(childId: string): Promise<Result<Meal, FeedFailure>> {
    return request(
      () =>
        client()
          .rpc("feed", {
            child: childId,
            full_minutes: MEAL_FULL_MINUTES,
            care_points: CARE_POINTS,
          })
          .select(COLUMNS)
          .single(),
      (data) => parse(rowSchema, data),
      FEED_RAISED,
    );
  }

  function cleanPoop(mealId: string): Promise<Result<Meal, CleanFailure>> {
    return request(
      () =>
        client()
          .rpc("clean_poop", { meal: mealId, care_points: CARE_POINTS })
          .select(COLUMNS)
          .single(),
      (data) => parse(rowSchema, data),
      CLEAN_RAISED,
    );
  }

  function watchMeals(familyId: string, onChange: (change: MealsChange) => void) {
    const data = client();
    const channel = data
      .channel(`meals:${familyId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "meals", filter: `family_id=eq.${familyId}` },
        () => onChange("changed"),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "meals", filter: `family_id=eq.${familyId}` },
        () => onChange("changed"),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") onChange("reconnected");
      });
    return () => {
      void data.removeChannel(channel);
    };
  }

  return { listMeals, feed, cleanPoop, watchMeals };
}

/** Shared repository for the app. */
export const mealsRepository = createMealsRepository(getSupabase);
