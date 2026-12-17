import type { Meal } from "@/data/mealsRepository";
import type { DigestedMeal } from "@/domain/meal";
import type { MealsState } from "./mealsStore";

/** The family's meals as the domain reads them, or none while they are read or could not be. */
export function digestedMeals(state: MealsState): DigestedMeal[] {
  return state.status === "ready" ? state.meals.map(digested) : [];
}

function digested({ id, childId, eatenAt, cleanedAt }: Meal): DigestedMeal {
  return { id, childId, eatenAt: new Date(eatenAt), cleaned: cleanedAt !== null };
}
