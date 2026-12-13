import { describe, expect, it } from "vitest";
import { getIngredient } from "../data/ingredients";
import { allRecipes } from "../data/recipes";
import {
  answersKey,
  avoidTokens,
  budgetForPlan,
  generatePlan,
  isBlocked,
  macroTargets,
  matchesAvoid,
  repricePlan,
  resolvePantry,
  swapMeal,
} from "../lib/generate";
import { loadState, saveState } from "../lib/storage";
import { defaultAnswers, type Answers, type Goal, type Plan } from "../types";

function answers(partial: Partial<Answers>): Answers {
  return { ...defaultAnswers(), ...partial };
}

function planOf(partial: Partial<Answers>, prices: Record<string, number> = {}): Plan {
  const result = generatePlan(answers(partial), prices);
  if (!result.ok) throw new Error(result.reason);
  return result.plan;
}

function expectCalories(partial: Partial<Answers>): void {
  const built = planOf(partial);
  const target = partial.caloriesPerMeal ?? defaultAnswers().caloriesPerMeal;
  for (const meal of built.meals) {
    const ratio = Math.abs(meal.kcal - target) / target;
    expect(ratio, `${meal.title} is ${meal.kcal.toFixed(1)} kcal, target ${target}`).toBeLessThanOrEqual(0.1);
    expect(meal.ingredients.some((item) => item.role === "protein")).toBe(true);
    expect(meal.protein).toBeGreaterThan(0);
    expect(meal.cost).toBeGreaterThan(0);
  }
}

describe("generatePlan", () => {
  it("is deterministic for the same answers", () => {
    const input = answers({
      proteins: ["salmon", "chicken-breast", "tofu"],
      carbs: ["jasmine-rice", "potato"],
      vegetables: ["broccoli", "cabbage"],
      days: 4,
      mealsPerDay: 3,
      caloriesPerMeal: 550,
      goal: "cut",
    });
    const first = generatePlan(input);
    const second = generatePlan(input);
    expect(first).toEqual(second);
  });

  it("lands within 10% of the calorie target across goals and plates", () => {
    const goals: Goal[] = ["cut", "maintain", "bulk"];
    const calories = [350, 500, 700, 900];
    const proteins = ["chicken-breast", "salmon", "shrimp", "eggs", "tofu", "lentils", "tempeh"];
    const carbs = ["jasmine-rice", "oats", "potato", "pasta", "bread"];
    for (const goal of goals) {
      for (const caloriesPerMeal of calories) {
        for (const protein of proteins) {
          for (const carb of carbs) {
            expectCalories({
              goal,
              caloriesPerMeal,
              proteins: [protein],
              carbs: [carb],
              vegetables: ["broccoli"],
              days: 2,
              mealsPerDay: 2,
              weeklyBudget: 400,
            });
          }
        }
      }
    }
  });

  it("keeps lean proteins close to the protein target when calories allow", () => {
    const built = planOf({
      proteins: ["chicken-breast"],
      carbs: ["jasmine-rice"],
      vegetables: ["broccoli"],
      caloriesPerMeal: 600,
      goal: "cut",
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 200,
    });
    const target = macroTargets(600, "cut");
    for (const meal of built.meals) {
      const gap = Math.abs(meal.protein - target.protein) / target.protein;
      expect(gap, `${meal.protein.toFixed(1)} g protein vs ${target.protein.toFixed(1)}`).toBeLessThanOrEqual(0.25);
    }
  });

  it("drops foods blocked by diet, allergy, or the avoid list", () => {
    const vegan = planOf({
      proteins: ["chicken-breast", "tofu", "eggs"],
      carbs: ["pasta", "jasmine-rice", "oats"],
      vegetables: ["broccoli", "spinach"],
      restrictions: ["vegan", "gluten-free"],
      days: 3,
      mealsPerDay: 2,
      weeklyBudget: 150,
    });
    const ids = vegan.meals.flatMap((meal) => meal.ingredients.map((item) => item.id));
    expect(ids).toContain("tofu");
    expect(ids).not.toContain("chicken-breast");
    expect(ids).not.toContain("eggs");
    expect(ids).not.toContain("pasta");
    expect(ids).not.toContain("oats");
    expect(vegan.droppedFoods).toEqual(expect.arrayContaining(["Chicken breast", "Eggs", "Pasta", "Oats"]));

    const allergic = planOf({
      proteins: ["shrimp", "salmon", "chicken-thigh"],
      carbs: ["potato"],
      vegetables: ["cabbage"],
      allergies: ["shellfish", "fish"],
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 100,
    });
    const proteinIds = allergic.meals.map((meal) => meal.proteinId);
    expect(proteinIds.every((id) => id === "chicken-thigh")).toBe(true);

    const avoided = planOf({
      proteins: ["chicken-breast"],
      carbs: ["jasmine-rice", "brown-rice", "potato"],
      vegetables: ["broccoli", "carrot"],
      avoidText: "no rice, broccoli",
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 100,
    });
    const used = new Set(avoided.meals.flatMap((meal) => meal.ingredients.map((item) => item.id)));
    expect(used.has("jasmine-rice")).toBe(false);
    expect(used.has("brown-rice")).toBe(false);
    expect(used.has("broccoli")).toBe(false);
    expect(used.has("potato")).toBe(true);
    expect(used.has("carrot")).toBe(true);
  });

  it("shifts to cheaper foods so a tight but possible budget holds", () => {
    const built = planOf({
      weeklyBudget: 60,
      days: 7,
      mealsPerDay: 3,
      caloriesPerMeal: 550,
      goal: "maintain",
      proteins: ["salmon", "shrimp", "chicken-thigh", "eggs"],
      carbs: ["quinoa", "jasmine-rice"],
      vegetables: ["asparagus", "cabbage"],
      budgetPreset: "tight",
    });
    expect(built.budgetForPlan).toBeCloseTo(60, 5);
    expect(built.estimatedCost).toBeLessThanOrEqual(built.budgetForPlan + 0.02);
    expect(built.withinBudget).toBe(true);
    expect(built.adjustedForBudget).toBe(true);
    expect(built.meals.some((meal) => meal.proteinId !== "salmon")).toBe(true);
    expect(built.warnings.some((warning) => warning.toLowerCase().includes("cheaper"))).toBe(true);
  });

  it("keeps a preferred protein when the budget can afford it", () => {
    const built = planOf({
      weeklyBudget: 250,
      days: 3,
      mealsPerDay: 2,
      caloriesPerMeal: 500,
      proteins: ["salmon", "chicken-breast"],
      carbs: ["jasmine-rice"],
      vegetables: ["broccoli"],
    });
    expect(built.withinBudget).toBe(true);
    expect(built.adjustedForBudget).toBe(false);
    expect(built.meals.some((meal) => meal.proteinId === "salmon")).toBe(true);
  });

  it("says so when even the cheapest plate cannot hit a tiny budget", () => {
    const built = planOf({
      weeklyBudget: 15,
      days: 7,
      mealsPerDay: 3,
      caloriesPerMeal: 700,
      proteins: ["salmon"],
      carbs: ["quinoa"],
      vegetables: ["asparagus"],
    });
    expect(built.withinBudget).toBe(false);
    expect(built.meals.every((meal) => meal.proteinId === "salmon")).toBe(true);
    expect(built.warnings.some((warning) => warning.toLowerCase().includes("over"))).toBe(true);
    expect(built.estimatedCost).toBeGreaterThan(built.budgetForPlan);
  });

  it("builds a shopping list that matches the meals and groups sections", () => {
    const built = planOf({
      proteins: ["chicken-breast", "eggs"],
      carbs: ["jasmine-rice"],
      vegetables: ["broccoli", "cabbage"],
      days: 4,
      mealsPerDay: 2,
      caloriesPerMeal: 500,
      weeklyBudget: 200,
    });
    const fromMeals = new Map<string, { grams: number; cost: number }>();
    for (const meal of built.meals) {
      for (const ingredient of meal.ingredients) {
        const current = fromMeals.get(ingredient.id) ?? { grams: 0, cost: 0 };
        current.grams += ingredient.purchaseGrams;
        current.cost += ingredient.cost;
        fromMeals.set(ingredient.id, current);
      }
    }
    for (const [id, total] of fromMeals) {
      const line = built.shopping.find((item) => item.id === id);
      expect(line, id).toBeTruthy();
      expect(line?.purchaseGrams).toBeCloseTo(total.grams, 5);
      expect(line?.cost).toBeCloseTo(total.cost, 5);
    }
    const saltLines = built.shopping.filter((item) => item.id === "salt");
    expect(saltLines).toHaveLength(1);
    expect(saltLines[0]?.section).toBe("basics");
    const pepperLines = built.shopping.filter((item) => item.id === "black-pepper");
    expect(pepperLines).toHaveLength(1);
    expect(built.shopping.some((item) => item.id === "soy-sauce")).toBe(false);
    const shoppingCost = built.shopping.reduce((sum, item) => sum + item.cost, 0);
    expect(built.estimatedCost).toBeCloseTo(shoppingCost, 2);
    expect(built.batchSteps.length).toBeGreaterThan(2);
    const rice = built.shopping.find((item) => item.id === "jasmine-rice");
    expect(rice?.name.toLowerCase()).toContain("dry");
    expect(rice && rice.purchaseGrams).toBeLessThan(
      built.meals.reduce((sum, meal) => {
        const line = meal.ingredients.find((item) => item.id === "jasmine-rice");
        return sum + (line?.grams ?? 0);
      }, 0),
    );
  });

  it("scales the weekly budget to the number of days", () => {
    expect(budgetForPlan(answers({ weeklyBudget: 70, days: 7 }))).toBeCloseTo(70);
    expect(budgetForPlan(answers({ weeklyBudget: 70, days: 3 }))).toBeCloseTo(30);
    const built = planOf({
      weeklyBudget: 70,
      days: 3,
      mealsPerDay: 1,
      proteins: ["eggs"],
      carbs: ["oats"],
      vegetables: ["spinach"],
    });
    expect(built.budgetForPlan).toBeCloseTo(30);
  });

  it("swaps a meal to a different combination and reprices from edited estimates", () => {
    const built = planOf({
      proteins: ["chicken-breast", "tofu"],
      carbs: ["jasmine-rice", "potato"],
      vegetables: ["broccoli", "carrot"],
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 200,
    });
    const swapped = swapMeal(built, built.meals[0].id, answers({
      proteins: ["chicken-breast", "tofu"],
      carbs: ["jasmine-rice", "potato"],
      vegetables: ["broccoli", "carrot"],
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 200,
    }));
    expect(swapped.ok).toBe(true);
    if (!swapped.ok) return;
    expect(swapped.changed).toBe(true);
    expect(swapped.plan.meals[0].title).not.toBe(built.meals[0].title);
    expect(swapped.plan.meals[1]).toEqual(built.meals[1]);
    const target = built.targets.kcal;
    expect(Math.abs(swapped.plan.meals[0].kcal - target) / target).toBeLessThanOrEqual(0.1);

    const pricey = repricePlan(swapped.plan, { salmon: 9, "chicken-breast": 4 });
    const chicken = pricey.meals.flatMap((meal) => meal.ingredients).find((item) => item.id === "chicken-breast");
    const original = swapped.plan.meals.flatMap((meal) => meal.ingredients).find((item) => item.id === "chicken-breast");
    if (chicken && original) {
      expect(chicken.grams).toBe(original.grams);
      expect(chicken.cost).toBeGreaterThan(original.cost);
    }
  });

  it("uses the database nutrition per 100 g", () => {
    const chicken = getIngredient("chicken-breast");
    expect(chicken).toBeTruthy();
    const built = planOf({
      proteins: ["chicken-breast"],
      carbs: ["jasmine-rice"],
      vegetables: ["cabbage"],
      days: 1,
      mealsPerDay: 1,
      caloriesPerMeal: 500,
      weeklyBudget: 50,
    });
    const line = built.meals[0].ingredients.find((item) => item.id === "chicken-breast");
    expect(line).toBeTruthy();
    if (!line || !chicken) return;
    expect(line.kcal).toBeCloseTo((chicken.kcal * line.grams) / 100, 5);
    expect(line.protein).toBeCloseTo((chicken.protein * line.grams) / 100, 5);
  });
});

describe("recipes", () => {
  it("has a broad library and selects recipes that match cuisine, protein, and easy mode", () => {
    expect(allRecipes().length).toBeGreaterThanOrEqual(30);
    const cuisines = ["asian", "chinese", "japanese", "korean", "thai", "mexican", "italian", "mediterranean", "american"] as const;
    for (const cuisine of cuisines) {
      expect(allRecipes().some((recipe) => recipe.cuisines.includes(cuisine))).toBe(true);
    }

    const italian = planOf({
      proteins: ["chicken-breast"],
      cuisines: ["italian"],
      carbs: ["pasta", "jasmine-rice"],
      vegetables: ["broccoli", "tomato"],
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 150,
    });
    expect(italian.meals.every((meal) => meal.cuisines.includes("italian"))).toBe(true);
    expect(italian.meals.every((meal) => meal.steps.length >= 3)).toBe(true);
    expect(italian.meals.every((meal) => meal.recipeId.length > 0)).toBe(true);

    const easy = planOf({
      proteins: ["salmon", "shrimp"],
      cuisines: ["japanese", "thai"],
      easy: true,
      carbs: ["jasmine-rice"],
      vegetables: ["broccoli"],
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 150,
    });
    expect(easy.meals.every((meal) => meal.easy)).toBe(true);
    expect(easy.meals.every((meal) => meal.proteinId === "salmon" || meal.proteinId === "shrimp")).toBe(true);
  });

  it("keeps excluded foods out of recipes and dedupes pantry basics", () => {
    const allergic = planOf({
      proteins: ["shrimp", "salmon"],
      cuisines: ["japanese", "thai"],
      carbs: ["jasmine-rice"],
      vegetables: ["broccoli", "cucumber"],
      allergies: ["shellfish"],
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 120,
    });
    expect(allergic.meals.every((meal) => meal.proteinId === "salmon")).toBe(true);
    expect(allergic.meals.some((meal) => meal.ingredients.some((item) => item.id === "shrimp"))).toBe(false);

    const minimal = planOf({
      proteins: ["chicken-thigh"],
      cuisines: ["korean"],
      spiceLevel: "minimal",
      carbs: ["jasmine-rice"],
      vegetables: ["cabbage"],
      days: 2,
      mealsPerDay: 2,
      weeklyBudget: 80,
    });
    const basics = minimal.shopping.filter((item) => item.section === "basics").map((item) => item.id);
    expect(basics).toContain("salt");
    expect(basics).toContain("garlic-powder");
    expect(basics).not.toContain("soy-sauce");
    expect(new Set(basics).size).toBe(basics.length);

    const everyday = planOf({
      proteins: ["chicken-thigh"],
      cuisines: ["korean"],
      spiceLevel: "everyday",
      carbs: ["jasmine-rice"],
      vegetables: ["cabbage"],
      days: 1,
      mealsPerDay: 1,
      weeklyBudget: 40,
    });
    expect(everyday.shopping.filter((item) => item.id === "soy-sauce")).toHaveLength(1);
    expect(everyday.meals[0].steps.some((step) => step.toLowerCase().includes("soy"))).toBe(true);
  });
});

describe("filters", () => {
  it("parses avoid text and blocks tagged foods", () => {
    expect(avoidTokens("No shrimp, and mushrooms / gluten")).toEqual(["shrimp", "mushrooms", "gluten"]);
    const shrimp = getIngredient("shrimp");
    const pasta = getIngredient("pasta");
    expect(shrimp && matchesAvoid(shrimp, ["shrimp"])).toBe(true);
    expect(pasta && matchesAvoid(pasta, ["gluten"])).toBe(true);
    const veganAnswers = answers({ restrictions: ["vegan"], proteins: ["chicken-breast", "tofu"] });
    expect(shrimp && isBlocked(shrimp, answers({ allergies: ["shellfish"] }))).toBe(true);
    expect(getIngredient("chicken-breast") && isBlocked(getIngredient("chicken-breast")!, veganAnswers)).toBe(true);
    expect(getIngredient("tofu") && isBlocked(getIngredient("tofu")!, veganAnswers)).toBe(false);
    const resolved = resolvePantry(veganAnswers);
    expect(resolved.ok).toBe(false);
  });
});

describe("storage", () => {
  it("round-trips answers and a plan", () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    };
    Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

    const built = planOf({
      proteins: ["eggs"],
      carbs: ["oats"],
      vegetables: ["spinach"],
      days: 2,
      mealsPerDay: 2,
    });
    const input = answers({
      proteins: ["eggs"],
      carbs: ["oats"],
      vegetables: ["spinach"],
      days: 2,
      mealsPerDay: 2,
    });
    saveState({
      answers: input,
      step: 5,
      phase: "results",
      plan: built,
      priceOverrides: { eggs: 0.4 },
      checked: ["eggs"],
      theme: "dark",
      answersKey: answersKey(input),
    });
    const loaded = loadState();
    expect(loaded?.phase).toBe("results");
    expect(loaded?.answers.proteins).toEqual(["eggs"]);
    expect(loaded?.plan?.meals).toHaveLength(4);
    expect(loaded?.priceOverrides.eggs).toBe(0.4);
    expect(loaded?.checked).toEqual(["eggs"]);
    expect(loaded?.theme).toBe("dark");
  });
});
