import { expect, it } from "vitest";
import { getRecipe } from "../data/recipes";
import { generatePlan } from "../lib/generate";
import { defaultAnswers } from "../types";

it("generates each new recipe with its cookware", () => {
  for (const id of ["one-pot-lentil-potato-carrot-stew","microwave-savory-egg-sweet-potato","rice-cooker-thighs-green-beans","air-fryer-tofu-potato-cauliflower","no-cook-chickpea-cucumber-tortillas","vietnamese-pork-cabbage-soup"]) {
    const r = getRecipe(id)!;
    expect(r).toBeDefined();
    const result = generatePlan({
      ...defaultAnswers(),
      proteins: [r.proteinId],
      carbs: [r.carbId],
      vegetables: [r.vegetableId],
      cuisines: r.cuisines,
      days: 2,
      mealsPerDay: 2,
      caloriesPerMeal: 500,
      weeklyBudget: 200,
      equipment: r.cookware.map((group) => group[0]),
    });
    if (!result.ok) throw new Error(result.reason);
    const meals = result.plan.meals.filter((m) => m.recipeId === id);
        expect(meals.length).toBeGreaterThan(0);
    for (const meal of meals) {
      expect(meal.cost).toBeGreaterThan(0);
      expect(meal.steps.join(" ")).not.toMatch(/\{/);
    }
  }
});
