"use client";

import { createContext, useContext } from "react";
import type { CleanFailure, FeedFailure, Meal } from "@/data/mealsRepository";
import type { Result } from "@/data/result";
import type { MealsState } from "./mealsStore";

export type MealsStore = {
  state: MealsState;
  /** Reads the meals again, for example after a network failure. */
  reload(): void;
  /** Feeds a child's creature; once saved, the meal is among the meals. */
  feed(childId: string): Promise<Result<Meal, FeedFailure>>;
  /** Cleans the poop of a meal, once; once saved, the meal is cleaned. */
  clean(mealId: string): Promise<Result<Meal, CleanFailure>>;
};

/** The family's meals, provided by MealsProvider in the parent pages' layout. */
export const MealsContext = createContext<MealsStore | null>(null);

export function useMeals(): MealsStore {
  const store = useContext(MealsContext);
  if (!store) throw new Error("useMeals must be used inside MealsProvider");
  return store;
}
