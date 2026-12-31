import { describe, expect, it } from "vitest";
import { getIngredient, ingredientsByKind } from "../data/ingredients";
import {
  COOKWARE_IDS,
  meetsCookware,
  MINIMAL_KIT,
  normalizeCookware,
  READY_PROTEINS,
} from "../data/cookware";
import { ALL_CURATED } from "../data/curated";
import { COOK_METHODS, CUISINE_IDS } from "../data/curated/schema";
import { methodSuitsProtein } from "../data/generator";
import { pairingOk } from "../data/pairing";
import { allRecipes, curatedRecipes, getRecipe, recipeSteps } from "../data/recipes";
import { cookwareSummary, fittingRecipes, generatePlan, resolvePantry, swapMeal } from "../lib/generate";
import { loadState } from "../lib/storage";
import { defaultAnswers, type Answers } from "../types";

const ids = (kind: "protein" | "carb" | "vegetable") => new Set(ingredientsByKind(kind).map((item) => item.id));

function answers(partial: Partial<Answers>): Answers {
  return {
    ...defaultAnswers(),
    proteins: ids("protein") instanceof Set ? [...ids("protein")] : [],
    carbs: [...ids("carb")],
    vegetables: [...ids("vegetable")],
    days: 3,
    mealsPerDay: 3,
    weeklyBudget: 200,
    ...partial,
  };
}

describe("recipe library", () => {
  it("has thousands of recipes, keeping the 43 hand-written ones as featured", () => {
    const all = allRecipes();
    expect(curatedRecipes()).toHaveLength(43);
    expect(all.length).toBeGreaterThanOrEqual(10000);
    expect(all.slice(0, 43).every((recipe) => recipe.featured)).toBe(true);
  });

  it("has unique ids and unique names", () => {
    const all = allRecipes();
    expect(new Set(all.map((recipe) => recipe.id)).size).toBe(all.length);
    expect(new Set(all.map((recipe) => recipe.name.toLowerCase())).size).toBe(all.length);
  });

  it("is deterministic", () => {
    const first = allRecipes().map((recipe) => recipe.id + recipe.name);
    const second = allRecipes().map((recipe) => recipe.id + recipe.name);
    expect(first).toEqual(second);
  });

  it("only uses known ingredients, methods, and cuisines", () => {
    for (const recipe of allRecipes()) {
      expect(ids("protein").has(recipe.proteinId), recipe.id).toBe(true);
      expect(ids("carb").has(recipe.carbId), recipe.id).toBe(true);
      expect(ids("vegetable").has(recipe.vegetableId), recipe.id).toBe(true);
      expect(COOK_METHODS).toContain(recipe.method);
      expect(recipe.cuisines.length).toBeGreaterThan(0);
      for (const cuisine of recipe.cuisines) expect(CUISINE_IDS).toContain(cuisine);
    }
  });

  it("every generated recipe passes the pairing rules", () => {
    for (const recipe of allRecipes()) {
      if (recipe.featured) continue;
      const cuisine = recipe.cuisines.find((tag) => tag !== "asian") ?? recipe.cuisines[0];
      expect(
        pairingOk(recipe.proteinId, recipe.carbId, recipe.vegetableId, recipe.method, cuisine),
        `${recipe.id} breaks pairing rules`,
      ).toBe(true);
      expect(methodSuitsProtein(recipe.method, recipe.proteinId), recipe.id).toBe(true);
    }
  });

  it("never pairs nonsense like tuna with oats or pancakes", () => {
    const bad = allRecipes().filter(
      (recipe) =>
        !recipe.featured &&
        ((recipe.carbId === "oats" && recipe.proteinId !== "eggs" && recipe.proteinId !== "cottage-cheese") ||
          (recipe.proteinId === "tuna" && !["cold", "nocook"].includes(recipe.method)) ||
          (recipe.method === "nocook" && !READY_PROTEINS.has(recipe.proteinId))),
    );
    expect(bad).toEqual([]);
  });

  it("declares valid cookware on every recipe, with no grill", () => {
    for (const recipe of allRecipes()) {
      expect(Array.isArray(recipe.cookware), recipe.id).toBe(true);
      for (const group of recipe.cookware) {
        expect(group.length, recipe.id).toBeGreaterThan(0);
        for (const item of group) expect(COOKWARE_IDS, recipe.id).toContain(item);
      }
      if (recipe.method === "nocook") expect(recipe.cookware).toEqual([]);
      if (recipe.method === "sheet") expect(recipe.cookware.some((group) => group.includes("oven"))).toBe(true);
      if (recipe.method === "airfryer") expect(recipe.cookware.some((group) => group.includes("air-fryer"))).toBe(true);
      if (recipe.method === "ricecooker") expect(recipe.cookware).toEqual([["rice-cooker"]]);
      if (recipe.method === "slowcooker") expect(recipe.cookware.some((group) => group.includes("slow-cooker"))).toBe(true);
      if (recipe.method === "onepot") expect(recipe.cookware).toEqual([["pot"]]);
      if (recipe.method === "microwave") expect(recipe.cookware.some((group) => group.includes("microwave"))).toBe(true);
    }
    expect(JSON.stringify(allRecipes())).not.toMatch(/grill/i);
  });

  it("gives every recipe a lead line and short steps with no leftover placeholders", () => {
    for (const recipe of allRecipes()) {
      expect(recipe.lead.length).toBeGreaterThan(10);
      const steps = recipeSteps(recipe, "salt and pepper");
      expect(steps.length).toBeGreaterThanOrEqual(3);
      expect(steps.length).toBeLessThanOrEqual(8);
      for (const step of steps) {
        expect(step.replaceAll("{protein}", "x").replaceAll("{carb}", "x").replaceAll("{veg}", "x")).not.toMatch(/\{/);
      }
    }
  });

  it("covers every method so small kitchens get variety", () => {
    const methods = new Set(allRecipes().map((recipe) => recipe.method));
    for (const method of COOK_METHODS) expect(methods).toContain(method);
  });
});

describe("curated recipes", () => {
  it("follow the schema in CONTRIBUTING-recipes.md", () => {
    const seen = new Set<string>();
    for (const recipe of ALL_CURATED) {
      expect(recipe.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(recipe.id.startsWith("gen-")).toBe(false);
      expect(seen.has(recipe.id)).toBe(false);
      seen.add(recipe.id);
      expect(getIngredient(recipe.proteinId)?.kind).toBe("protein");
      expect(getIngredient(recipe.carbId)?.kind).toBe("carb");
      expect(getIngredient(recipe.vegetableId)?.kind).toBe("vegetable");
      expect(COOK_METHODS).toContain(recipe.method);
      for (const group of recipe.cookware ?? []) for (const item of group) expect(COOKWARE_IDS).toContain(item);
      if (recipe.sourceUrl) expect(recipe.sourceUrl).toMatch(/^https?:\/\//);
      expect(getRecipe(recipe.id)?.featured).toBe(true);
    }
  });
});

describe("cookware filtering", () => {
  it("defaults to the minimal kit: pan, pot, and microwave", () => {
    expect(defaultAnswers().equipment).toEqual(MINIMAL_KIT);
  });

  it("maps older saved equipment to the new cookware ids", () => {
    expect(normalizeCookware(["stovetop", "oven", "microwave"])).toEqual(["skillet", "pot", "oven", "microwave"]);
    expect(normalizeCookware(["instant-pot", "air-fryer"])).toEqual(["slow-cooker", "air-fryer"]);
    expect(normalizeCookware("junk")).toEqual(MINIMAL_KIT);
  });

  it("migrates old saved answers in localStorage", () => {
    const memory = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => void memory.set(key, value),
        removeItem: (key: string) => void memory.delete(key),
      },
    });
    memory.set(
      "aidan-meal-prep-v1",
      JSON.stringify({ answers: { ...defaultAnswers(), equipment: ["stovetop", "instant-pot"] }, step: 7, phase: "quiz" }),
    );
    const loaded = loadState();
    expect(loaded?.answers.equipment).toEqual(["skillet", "pot", "slow-cooker"]);
    expect(loaded?.step).toBe(7);
  });

  it("only returns recipes whose cookware requirements are all met", () => {
    const kits = [
      [],
      ["microwave"],
      ["pot"],
      MINIMAL_KIT,
      ["oven"],
      ["rice-cooker"],
      ["air-fryer", "microwave"],
      ["slow-cooker"],
      COOKWARE_IDS,
    ];
    for (const kit of kits) {
      const input = answers({ equipment: kit });
      const resolved = resolvePantry(input);
      if (!resolved.ok) throw new Error(resolved.reason);
      const fitting = fittingRecipes(input, resolved.pantry);
      for (const recipe of fitting) expect(meetsCookware(recipe.cookware, kit), `${recipe.id} with ${kit}`).toBe(true);
      const plan = generatePlan(input);
      if (!plan.ok) throw new Error(`${kit}: ${plan.reason}`);
      for (const meal of plan.plan.meals) {
        const recipe = allRecipes().find((item) => item.id === meal.recipeId)!;
        expect(meetsCookware(recipe.cookware, kit), `${meal.recipeId} with ${kit}`).toBe(true);
      }
    }
  });

  it("gives the minimal kit thousands of recipes and keeps swaps inside the kit", () => {
    const input = answers({ equipment: MINIMAL_KIT });
    const resolved = resolvePantry(input);
    if (!resolved.ok) throw new Error(resolved.reason);
    expect(fittingRecipes(input, resolved.pantry).length).toBeGreaterThan(2000);
    const plan = generatePlan(input);
    if (!plan.ok) throw new Error(plan.reason);
    let current = plan.plan;
    for (let round = 0; round < 6; round += 1) {
      const swapped = swapMeal(current, current.meals[0].id, input);
      if (!swapped.ok) throw new Error(swapped.reason);
      current = swapped.plan;
      const recipe = allRecipes().find((item) => item.id === current.meals[0].recipeId)!;
      expect(meetsCookware(recipe.cookware, MINIMAL_KIT)).toBe(true);
    }
  });

  it("never puts an oven, air fryer, or slow cooker recipe in a minimal-kit plan", () => {
    const input = answers({ equipment: MINIMAL_KIT, days: 7, mealsPerDay: 4 });
    const plan = generatePlan(input);
    if (!plan.ok) throw new Error(plan.reason);
    for (const meal of plan.plan.meals) {
      const recipe = allRecipes().find((item) => item.id === meal.recipeId)!;
      expect(["sheet", "airfryer", "slowcooker", "ricecooker"]).not.toContain(recipe.method);
    }
  });

  it("allows no-cook recipes even with no cookware, and explains when nothing fits", () => {
    const none = answers({ equipment: [], proteins: ["tuna"], carbs: ["bread"], vegetables: ["cucumber"] });
    const plan = generatePlan(none);
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.plan.meals.every((meal) => meal.cookware === "no cooking")).toBe(true);

    const impossible = answers({ equipment: [], proteins: ["chicken-breast"], carbs: ["jasmine-rice"], vegetables: ["broccoli"] });
    const failed = generatePlan(impossible);
    expect(failed.ok).toBe(false);
    if (!failed.ok) expect(failed.reason).toMatch(/cookware/i);
  });

  it("warns kindly when only a few recipes fit", () => {
    const input = answers({ equipment: [], proteins: ["tuna", "cottage-cheese"], carbs: ["bread"], vegetables: ["cucumber", "tomato"] });
    const plan = generatePlan(input);
    if (!plan.ok) throw new Error(plan.reason);
    const summary = cookwareSummary(input);
    expect(summary.fitting).toBeGreaterThan(0);
    if (summary.fitting < 12) {
      expect(plan.plan.warnings.some((warning) => /may repeat/.test(warning))).toBe(true);
    }
  });

  it("plans stay deterministic with cookware", () => {
    const input = answers({ equipment: ["microwave", "rice-cooker"] });
    expect(generatePlan(input)).toEqual(generatePlan(input));
  });
});
