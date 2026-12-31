import { CARB_COOK, fillAmount, PROTEIN_COOK } from "../data/cooking";
import { getIngredient, mustGet } from "../data/ingredients";
import {
  allRecipes,
  cuisineLabel,
  cuisineMatches,
  recipeSteps,
  type Recipe,
} from "../data/recipes";
import { purchasePhrase } from "./format";
import { describeCookware, meetsCookware, normalizeCookware } from "../data/cookware";
import { inferCookware } from "../data/generator";
import { recipeFitsCookware } from "../data/recipes";
import type {
  Answers,
  BatchStep,
  CookTime,
  FoodKind,
  Goal,
  Ingredient,
  MacroTargets,
  Meal,
  MealIngredient,
  Plan,
  PlanResult,
  ShoppingItem,
} from "../types";

const SLOT_LABELS: Record<number, string[]> = {
  1: ["Meal"],
  2: ["Lunch", "Dinner"],
  3: ["Breakfast", "Lunch", "Dinner"],
  4: ["Breakfast", "Lunch", "Dinner", "Evening snack"],
  5: ["Breakfast", "Morning snack", "Lunch", "Afternoon snack", "Dinner"],
  6: ["Breakfast", "Snack", "Lunch", "Snack", "Dinner", "Evening snack"],
};

const GOAL_SPLIT: Record<Goal, { p: number; c: number; f: number }> = {
  cut: { p: 0.4, c: 0.3, f: 0.3 },
  maintain: { p: 0.3, c: 0.45, f: 0.25 },
  bulk: { p: 0.25, c: 0.5, f: 0.25 },
};

export function macroTargets(calories: number, goal: Goal): MacroTargets {
  const split = GOAL_SPLIT[goal];
  return {
    kcal: calories,
    protein: (calories * split.p) / 4,
    carbs: (calories * split.c) / 4,
    fat: (calories * split.f) / 9,
  };
}

export function budgetForPlan(answers: Answers): number {
  return (answers.weeklyBudget * answers.days) / 7;
}

export function answersKey(answers: Answers): string {
  return JSON.stringify(answers);
}

export function avoidTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.!?]/g, " ")
    .split(/,|\/|;|&|\band\b|\n/)
    .map((part) => part.trim().replace(/^(no|avoid|without|allergic to|allergy to)\s+/, "").trim())
    .filter((part) => part.length >= 3);
}

export function matchesAvoid(ingredient: Ingredient, tokens: string[]): boolean {
  if (!tokens.length) return false;
  const fields = [
    ingredient.name,
    ingredient.shortName,
    ingredient.purchaseName,
    ...ingredient.aliases,
    ...ingredient.tags,
  ].map((field) => field.toLowerCase());
  return tokens.some((token) => fields.some((field) => field.includes(token)));
}

export function isBlocked(ingredient: Ingredient, answers: Answers): boolean {
  const tags = new Set(ingredient.tags);
  const vegan = answers.restrictions.includes("vegan");
  const vegetarian = vegan || answers.restrictions.includes("vegetarian");
  if (
    vegetarian &&
    (tags.has("meat") ||
      tags.has("poultry") ||
      tags.has("fish") ||
      tags.has("shellfish") ||
      tags.has("beef") ||
      tags.has("pork"))
  ) {
    return true;
  }
  if (vegan && (tags.has("egg") || tags.has("dairy"))) return true;
  const glutenFree = answers.restrictions.includes("gluten-free") || answers.allergies.includes("gluten");
  if (glutenFree && (tags.has("gluten") || tags.has("gluten-cross"))) return true;
  const dairyFree = answers.restrictions.includes("dairy-free") || answers.allergies.includes("dairy");
  if (dairyFree && tags.has("dairy")) return true;
  return answers.allergies.some((allergy) => tags.has(allergy));
}

export interface ResolvedPantry {
  proteins: Ingredient[];
  carbs: Ingredient[];
  vegetables: Ingredient[];
  dropped: string[];
}

export function resolvePantry(answers: Answers): { ok: true; pantry: ResolvedPantry } | { ok: false; reason: string } {
  const tokens = avoidTokens(answers.avoidText);
  const dropped: string[] = [];

  const keep = (ids: string[], kind: FoodKind): Ingredient[] => {
    const chosen: Ingredient[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) continue;
      seen.add(id);
      const ingredient = getIngredient(id);
      if (!ingredient || ingredient.kind !== kind) continue;
      if (isBlocked(ingredient, answers) || matchesAvoid(ingredient, tokens)) {
        dropped.push(ingredient.name);
        continue;
      }
      chosen.push(ingredient);
    }
    return chosen;
  };

  const proteins = orderProteins(keep(answers.proteins, "protein"), answers.cookTime);
  const carbs = keep(answers.carbs, "carb");
  const vegetables = keep(answers.vegetables, "vegetable");

  if (!answers.proteins.length) {
    return { ok: false, reason: "Pick at least one protein you want to eat." };
  }
  if (!proteins.length) {
    return {
      ok: false,
      reason: "Those restrictions remove every protein you picked. Add one that still fits, or ease a restriction.",
    };
  }
  if (!answers.carbs.length) {
    return { ok: false, reason: "Pick at least one carb." };
  }
  if (!carbs.length) {
    return {
      ok: false,
      reason: "Those restrictions remove every carb you picked. Add another, or ease a restriction.",
    };
  }
  if (!answers.vegetables.length) {
    return { ok: false, reason: "Pick at least one vegetable." };
  }
  if (!vegetables.length) {
    return {
      ok: false,
      reason: "Those restrictions remove every vegetable you picked. Add another, or ease a restriction.",
    };
  }

  return { ok: true, pantry: { proteins, carbs, vegetables, dropped } };
}

function orderProteins(proteins: Ingredient[], cookTime: CookTime): Ingredient[] {
  if (cookTime !== "quick") return proteins;
  return proteins
    .map((item, index) => ({ item, index }))
    .sort((a, b) => Number(b.item.fast) - Number(a.item.fast) || a.index - b.index)
    .map((row) => row.item);
}

function unitPrice(id: string, overrides: Record<string, number>): number {
  const override = overrides[id];
  if (typeof override === "number" && Number.isFinite(override) && override >= 0) return override;
  return mustGet(id).pricePer100g;
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function snap(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function vegGramsFor(calories: number, veg: Ingredient): number {
  const raw = calories < 380 ? 80 : calories < 520 ? 110 : calories < 700 ? 140 : 160;
  return snap(clamp(raw, veg.portion.min, veg.portion.max), 5);
}

interface Portions {
  protein: number;
  carb: number;
  vegetable: number;
  fat: number;
}

function solvePortions(
  protein: Ingredient,
  carb: Ingredient,
  veg: Ingredient,
  oil: Ingredient | null,
  targets: MacroTargets,
): Portions {
  const vegetable = vegGramsFor(targets.kcal, veg);
  const vegKcal = (veg.kcal * vegetable) / 100;
  const proteinStep = protein.id === "eggs" ? 50 : 5;
  const proteinFloor = protein.id === "eggs" ? 50 : Math.min(protein.portion.min, 60);

  let proteinGrams = (targets.protein / Math.max(protein.protein, 0.1)) * 100;
  proteinGrams = clamp(proteinGrams, proteinFloor, protein.portion.max);
  const proteinKcalCap = Math.max(targets.kcal * 0.45, targets.kcal * 0.78 - vegKcal);
  proteinGrams = Math.min(proteinGrams, (proteinKcalCap / Math.max(protein.kcal, 1)) * 100);
  proteinGrams = snap(clamp(proteinGrams, proteinFloor, protein.portion.max), proteinStep);

  while (
    proteinGrams - proteinStep >= proteinFloor &&
    (protein.kcal * proteinGrams) / 100 + vegKcal > targets.kcal * 0.9
  ) {
    proteinGrams -= proteinStep;
  }

  const fatMax = oil ? oil.portion.max : 0;

  const recomputeFat = (grams: number): number => {
    if (!oil) return 0;
    const fatNow = (protein.fat * grams + veg.fat * vegetable) / 100;
    const gap = targets.fat - fatNow;
    if (gap <= 0.4) return 0;
    const room = targets.kcal - (protein.kcal * grams) / 100 - vegKcal;
    if (room < 25) return 0;
    const byFat = (gap / oil.fat) * 100;
    const byRoom = ((room * 0.4) / oil.kcal) * 100;
    return Math.round(clamp(Math.min(byFat, byRoom), 0, fatMax));
  };

  let fat = recomputeFat(proteinGrams);

  const carbFor = (proteinG: number, fatG: number): number => {
    const base = (protein.kcal * proteinG + veg.kcal * vegetable + (oil ? oil.kcal * fatG : 0)) / 100;
    const raw = ((targets.kcal - base) / Math.max(carb.kcal, 1)) * 100;
    return Math.round(clamp(raw, 0, carb.portion.max));
  };

  let carbGrams = carbFor(proteinGrams, fat);

  for (let guard = 0; guard < 14; guard += 1) {
    const actual =
      (protein.kcal * proteinGrams + carb.kcal * carbGrams + veg.kcal * vegetable + (oil ? oil.kcal * fat : 0)) / 100;
    const error = targets.kcal - actual;
    if (Math.abs(error) <= Math.max(3, targets.kcal * 0.015)) break;
    if (error > 0) {
      if (carbGrams < carb.portion.max) {
        const add = Math.min(carb.portion.max - carbGrams, Math.max(1, Math.round((error / carb.kcal) * 100)));
        carbGrams += add;
      } else if (oil && fat < fatMax) {
        fat += 1;
        carbGrams = carbFor(proteinGrams, fat);
      } else {
        break;
      }
    } else if (fat > 0) {
      fat -= 1;
      carbGrams = carbFor(proteinGrams, fat);
    } else if (carbGrams > 0) {
      carbGrams = Math.max(0, carbGrams - Math.max(1, Math.round(((-error) / carb.kcal) * 100)));
    } else if (proteinGrams - proteinStep >= proteinFloor) {
      proteinGrams -= proteinStep;
      fat = recomputeFat(proteinGrams);
      carbGrams = carbFor(proteinGrams, fat);
    } else {
      break;
    }
  }

  let bestCarb = carbGrams;
  let bestError = Number.POSITIVE_INFINITY;
  const start = Math.max(0, carbGrams - 12);
  const end = Math.min(carb.portion.max, carbGrams + 12);
  for (let grams = start; grams <= end; grams += 1) {
    const actual =
      (protein.kcal * proteinGrams + carb.kcal * grams + veg.kcal * vegetable + (oil ? oil.kcal * fat : 0)) / 100;
    const error = Math.abs(actual - targets.kcal);
    if (error < bestError) {
      bestError = error;
      bestCarb = grams;
    }
  }

  return {
    protein: proteinGrams,
    carb: bestCarb,
    vegetable,
    fat,
  };
}

function scaledCost(ingredient: Ingredient, edibleGrams: number, overrides: Record<string, number>): number {
  const purchaseGrams = edibleGrams * ingredient.purchaseFactor;
  return (purchaseGrams * unitPrice(ingredient.id, overrides)) / 100;
}

function lineFrom(
  ingredient: Ingredient,
  grams: number,
  role: FoodKind,
  overrides: Record<string, number>,
): MealIngredient {
  const factor = grams / 100;
  return {
    id: ingredient.id,
    name: ingredient.name,
    role,
    grams,
    edibleForm: ingredient.edibleForm,
    purchaseGrams: grams * ingredient.purchaseFactor,
    purchaseName: ingredient.purchaseName,
    section: ingredient.section,
    kcal: ingredient.kcal * factor,
    protein: ingredient.protein * factor,
    carbs: ingredient.carbs * factor,
    fat: ingredient.fat * factor,
    cost: scaledCost(ingredient, grams, overrides),
  };
}

function fatChoice(answers: Answers): Ingredient | null {
  const tokens = avoidTokens(answers.avoidText);
  for (const id of ["olive-oil", "avocado"]) {
    const ingredient = mustGet(id);
    if (!isBlocked(ingredient, answers) && !matchesAvoid(ingredient, tokens)) return ingredient;
  }
  return null;
}

const ACCENT_IDS = { soy: "soy-sauce", chili: "chili-flakes", italian: "italian-seasoning" } as const;

function pantrySpecs(recipe: Recipe, answers: Answers): { id: string; grams: number }[] {
  const tokens = avoidTokens(answers.avoidText);
  if (recipe.seasonings) {
    return recipe.seasonings.filter((spec) => {
      const ingredient = getIngredient(spec.id);
      return ingredient ? !isBlocked(ingredient, answers) && !matchesAvoid(ingredient, tokens) : false;
    });
  }
  const specs = [
    { id: "salt", grams: 2 },
    { id: "black-pepper", grams: 1 },
    { id: "garlic-powder", grams: 2 },
  ];
  if (answers.spiceLevel === "everyday" && recipe.accent) {
    const grams = recipe.accent === "soy" ? 8 : recipe.accent === "chili" ? 1 : 1.5;
    specs.push({ id: ACCENT_IDS[recipe.accent], grams });
  }
  return specs.filter((spec) => {
    const ingredient = getIngredient(spec.id);
    return ingredient ? !isBlocked(ingredient, answers) && !matchesAvoid(ingredient, tokens) : false;
  });
}

function seasonPhrase(lines: MealIngredient[]): string {
  const ids = new Set(lines.map((line) => line.id));
  const parts: string[] = [];
  if (ids.has("salt")) parts.push("salt");
  if (ids.has("black-pepper")) parts.push("pepper");
  if (ids.has("garlic-powder")) parts.push("garlic powder");
  if (ids.has("soy-sauce")) parts.push("a small splash of soy sauce");
  if (ids.has("chili-flakes")) parts.push("a pinch of chili flakes");
  if (ids.has("italian-seasoning")) parts.push("Italian seasoning");
  return parts.length ? parts.join(", ") : "salt and pepper if you use them";
}

/** Recipes that match the chosen foods, cuisine, and easy mode, before cookware. */
export function matchingRecipes(answers: Answers, pantry: ResolvedPantry): Recipe[] {
  return allRecipes().filter((recipe) => {
    if (!pantry.proteins.some((item) => item.id === recipe.proteinId)) return false;
    if (answers.easy && !recipe.easy) return false;
    if (!cuisineMatches(recipe, answers.cuisines)) return false;
    if (recipe.seasonings && pantrySpecs(recipe, answers).length !== recipe.seasonings.length) return false;
    const carbs = recipe.flexCarb ? pantry.carbs : pantry.carbs.filter((item) => item.id === recipe.carbId);
    const vegetables = recipe.flexVeg ? pantry.vegetables : pantry.vegetables.filter((item) => item.id === recipe.vegetableId);
    return carbs.length > 0 && vegetables.length > 0;
  });
}

export function ownedCookware(answers: Answers): string[] {
  return normalizeCookware(answers.equipment);
}

/** Recipes that match the answers and can be made with the cookware the user has. */
export function fittingRecipes(answers: Answers, pantry: ResolvedPantry): Recipe[] {
  const owned = ownedCookware(answers);
  return matchingRecipes(answers, pantry).filter((recipe) => {
    if (!recipeFitsCookware(recipe, owned)) return false;
    const sides = sideOptions(recipe, pantry, owned);
    return sides.carbs.length > 0 && sides.vegetables.length > 0;
  });
}

export const FEW_RECIPES = 12;

/** How many recipes the current answers unlock, for the cookware step. */
export function cookwareSummary(answers: Answers): { matching: number; fitting: number; message: string } {
  const owned = ownedCookware(answers);
  const resolved = resolvePantry(answers);
  if (!resolved.ok) {
    const fitting = allRecipes().filter((recipe) => recipeFitsCookware(recipe, owned)).length;
    return {
      matching: allRecipes().length,
      fitting,
      message: `Your cookware can make ${fitting.toLocaleString("en-US")} of the ${allRecipes().length.toLocaleString("en-US")} recipes in the library.`,
    };
  }
  const matching = matchingRecipes(answers, resolved.pantry);
  const fitting = matching.filter((recipe) => recipeFitsCookware(recipe, owned)).length;
  let message = `${fitting.toLocaleString("en-US")} recipe${fitting === 1 ? "" : "s"} fit your foods and cookware.`;
  if (fitting === 0) {
    message += " Try adding a pan, a pot, or a microwave, or pick more foods.";
  } else if (fitting < FEW_RECIPES) {
    message += " That's only a few, so meals may repeat. Adding a pot, microwave, or rice cooker opens up more.";
  }
  return { matching: matching.length, fitting, message };
}

/**
 * Sides a recipe can use. A flexible recipe may swap in another chosen carb or
 * vegetable, but only if the recipe cooked with that swap still fits the
 * user's cookware (for example, swapping potatoes for rice needs a way to cook rice).
 */
function sideOptions(
  recipe: Recipe,
  pantry: ResolvedPantry,
  owned: readonly string[],
): { carbs: Ingredient[]; vegetables: Ingredient[] } {
  const carbPool = recipe.flexCarb ? pantry.carbs : pantry.carbs.filter((item) => item.id === recipe.carbId);
  const vegPool = recipe.flexVeg ? pantry.vegetables : pantry.vegetables.filter((item) => item.id === recipe.vegetableId);
  const fits = (carbId: string, vegId: string) =>
    (carbId === recipe.carbId && vegId === recipe.vegetableId) ||
    meetsCookware(inferCookware(recipe.method, recipe.proteinId, carbId, vegId), owned);
  return {
    carbs: carbPool.filter((carb) => vegPool.some((veg) => fits(carb.id, veg.id))),
    vegetables: vegPool.filter((veg) => carbPool.some((carb) => fits(carb.id, veg.id))),
  };
}

function cheapestSide(options: Ingredient[], overrides: Record<string, number>, kind: "carb" | "vegetable"): Ingredient {
  return [...options].sort((a, b) => {
    const cost = kind === "carb" ? carbScore(a, overrides) - carbScore(b, overrides) : unitPrice(a.id, overrides) - unitPrice(b.id, overrides);
    return cost || a.id.localeCompare(b.id);
  })[0];
}

interface RecipeDraft {
  recipe: Recipe;
  carb: Ingredient;
  vegetable: Ingredient;
  day: number;
  mealIndex: number;
  mealsPerDay: number;
  variant: number;
  oil: Ingredient | null;
  targets: MacroTargets;
  answers: Answers;
  overrides: Record<string, number>;
}

function makeRecipeMeal(draft: RecipeDraft): Meal {
  const protein = mustGet(draft.recipe.proteinId);
  const pantryLines = pantrySpecs(draft.recipe, draft.answers).map((spec) =>
    lineFrom(mustGet(spec.id), spec.grams, "pantry", draft.overrides),
  );
  const pantryKcal = pantryLines.reduce((sum, line) => sum + line.kcal, 0);
  const portions = solvePortions(protein, draft.carb, draft.vegetable, draft.oil, {
    ...draft.targets,
    kcal: Math.max(280, draft.targets.kcal - pantryKcal),
  });
  const ingredients: MealIngredient[] = [
    lineFrom(protein, portions.protein, "protein", draft.overrides),
    lineFrom(draft.vegetable, portions.vegetable, "vegetable", draft.overrides),
  ];
  if (portions.carb >= 8) ingredients.push(lineFrom(draft.carb, portions.carb, "carb", draft.overrides));
  if (draft.oil && portions.fat >= 1) ingredients.push(lineFrom(draft.oil, portions.fat, "fat", draft.overrides));
  ingredients.push(...pantryLines);

  const totals = ingredients.reduce(
    (sum, item) => ({
      kcal: sum.kcal + item.kcal,
      protein: sum.protein + item.protein,
      carbs: sum.carbs + item.carbs,
      fat: sum.fat + item.fat,
      cost: sum.cost + item.cost,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, cost: 0 },
  );
  const slots = SLOT_LABELS[draft.mealsPerDay] ?? SLOT_LABELS[3];
  const notes: string[] = [];
  if (!draft.oil) notes.push("Added fat is left off because oil and avocado are on your avoid list.");
  const steps = recipeSteps(draft.recipe, seasonPhrase(pantryLines)).map((step) =>
    step
      .replaceAll("{protein}", protein.shortName)
      .replaceAll("{carb}", draft.carb.shortName)
      .replaceAll("{veg}", draft.vegetable.shortName),
  );

  return {
    id: `d${draft.day}-m${draft.mealIndex}`,
    day: draft.day,
    mealIndex: draft.mealIndex,
    slotLabel: slots[draft.mealIndex] ?? `Meal ${draft.mealIndex + 1}`,
    title: draft.recipe.name,
    flavor: cuisineLabel(draft.recipe.cuisines),
    recipeId: draft.recipe.id,
    cuisines: draft.recipe.cuisines,
    steps,
    minutes: draft.recipe.minutes,
    easy: draft.recipe.easy,
    proteinId: protein.id,
    carbId: draft.carb.id,
    vegetableId: draft.vegetable.id,
    ingredients,
    kcal: totals.kcal,
    protein: totals.protein,
    carbs: totals.carbs,
    fat: totals.fat,
    cost: totals.cost,
    variant: draft.variant,
    note: notes.length ? notes.join(" ") : undefined,
    cookware: describeCookware(draft.recipe.cookware),
    featured: draft.recipe.featured,
    sourceUrl: draft.recipe.sourceUrl,
    creator: draft.recipe.creator,
  };
}

function chooseRecipe(fitting: Recipe[], pantry: ResolvedPantry, answers: Answers, index: number): Recipe {
  const proteinId = pantry.proteins[index % pantry.proteins.length].id;
  const preferCuisine = answers.cuisines.length ? answers.cuisines[index % answers.cuisines.length] : null;
  const pool = fitting.filter((recipe) => recipe.proteinId === proteinId);
  const list = pool.length ? pool : fitting;
  const ranked = [...list].sort((a, b) => {
    const score = (recipe: Recipe) => {
      let value = recipe.proteinId === proteinId ? 5 : 0;
      if (recipe.featured) value += 4;
      if (preferCuisine && cuisineMatches(recipe, [preferCuisine])) value += 3;
      if (answers.cookTime === "quick" && recipe.easy) value += 2;
      if (answers.spiceLevel === "minimal" && !recipe.accent) value += 1;
      return value;
    };
    return score(b) - score(a) || a.id.localeCompare(b.id);
  });
  return ranked[index % ranked.length];
}

function sidesFor(
  recipe: Recipe,
  pantry: ResolvedPantry,
  index: number,
  mode: "variety" | "cheap",
  overrides: Record<string, number>,
  answers: Answers,
): { carb: Ingredient; vegetable: Ingredient } {
  const { carbs, vegetables } = sideOptions(recipe, pantry, ownedCookware(answers));
  const owned = ownedCookware(answers);
  const pairOk = (carb: Ingredient, veg: Ingredient) =>
    (carb.id === recipe.carbId && veg.id === recipe.vegetableId) ||
    meetsCookware(inferCookware(recipe.method, recipe.proteinId, carb.id, veg.id), owned);
  let carb: Ingredient;
  let vegetable: Ingredient;
  if (mode === "cheap") {
    carb = cheapestSide(carbs, overrides, "carb");
    vegetable = cheapestSide(vegetables, overrides, "vegetable");
  } else {
    carb = carbs.find((item) => item.id === recipe.carbId) ?? carbs[index % carbs.length];
    vegetable = vegetables.find((item) => item.id === recipe.vegetableId) ?? vegetables[(index * 3 + 1) % vegetables.length];
  }
  if (!pairOk(carb, vegetable)) {
    const pairs: { carb: Ingredient; vegetable: Ingredient }[] = [];
    for (const c of carbs) for (const v of vegetables) if (pairOk(c, v)) pairs.push({ carb: c, vegetable: v });
    if (pairs.length) {
      if (mode === "cheap") {
        pairs.sort(
          (a, b) =>
            carbScore(a.carb, overrides) + unitPrice(a.vegetable.id, overrides) - (carbScore(b.carb, overrides) + unitPrice(b.vegetable.id, overrides)) ||
            a.carb.id.localeCompare(b.carb.id) ||
            a.vegetable.id.localeCompare(b.vegetable.id),
        );
        return pairs[0];
      }
      return pairs[index % pairs.length];
    }
  }
  return { carb, vegetable };
}

function planFoodCost(meals: Meal[]): number {
  return meals.reduce((sum, meal) => sum + meal.cost, 0);
}

function carbScore(ingredient: Ingredient, overrides: Record<string, number>): number {
  const price = unitPrice(ingredient.id, overrides) * ingredient.purchaseFactor;
  return price / Math.max(ingredient.kcal, 1);
}

function recipeMeal(
  recipe: Recipe,
  meal: Pick<Meal, "day" | "mealIndex" | "variant">,
  pantry: ResolvedPantry,
  answers: Answers,
  oil: Ingredient | null,
  targets: MacroTargets,
  overrides: Record<string, number>,
  mode: "variety" | "cheap",
  index: number,
): Meal {
  const sides = sidesFor(recipe, pantry, index, mode, overrides, answers);
  return makeRecipeMeal({
    recipe,
    carb: sides.carb,
    vegetable: sides.vegetable,
    day: meal.day,
    mealIndex: meal.mealIndex,
    mealsPerDay: answers.mealsPerDay,
    variant: meal.variant,
    oil,
    targets,
    answers,
    overrides,
  });
}

function fitToBudget(
  meals: Meal[],
  answers: Answers,
  pantry: ResolvedPantry,
  fitting: Recipe[],
  oil: Ingredient | null,
  targets: MacroTargets,
  overrides: Record<string, number>,
  budget: number,
): { meals: Meal[]; adjusted: boolean } {
  let working = meals.map((meal) => ({ ...meal, ingredients: meal.ingredients.map((item) => ({ ...item })) }));
  const signature = (meal: Meal) => `${meal.recipeId}|${meal.carbId}|${meal.vegetableId}`;
  const preferred = working.map(signature);
  if (planFoodCost(working) <= budget + 0.009) return { meals: working, adjusted: false };

  for (let pass = 0; pass < 3; pass += 1) {
    if (planFoodCost(working) <= budget + 0.009) break;
    let changed = false;
    const order = working.map((_, index) => index).sort((a, b) => working[b].cost - working[a].cost || a - b);
    for (const index of order) {
      if (planFoodCost(working) <= budget + 0.009) break;
      let best = working[index];
      for (const recipe of fitting) {
        const candidate = recipeMeal(recipe, { ...working[index], variant: 0 }, pantry, answers, oil, targets, overrides, "cheap", index);
        if (candidate.cost < best.cost - 0.01) best = candidate;
      }
      if (best !== working[index] && best.cost < working[index].cost - 0.01) {
        working[index] = best;
        changed = true;
      }
    }
    if (!changed) break;
  }

  return { meals: working, adjusted: working.some((meal, index) => signature(meal) !== preferred[index]) };
}

function buildShopping(meals: Meal[], overrides: Record<string, number>): ShoppingItem[] {
  const grouped = new Map<string, ShoppingItem>();
  for (const meal of meals) {
    for (const ingredient of meal.ingredients) {
      const existing = grouped.get(ingredient.id);
      if (existing) {
        existing.purchaseGrams += ingredient.purchaseGrams;
        existing.cost += ingredient.cost;
      } else {
        const source = mustGet(ingredient.id);
        grouped.set(ingredient.id, {
          id: ingredient.id,
          name: ingredient.purchaseName,
          section: ingredient.section,
          purchaseGrams: ingredient.purchaseGrams,
          cost: ingredient.cost,
          pricePer100g: unitPrice(ingredient.id, overrides),
          edibleNote:
            source.section === "basics"
              ? "Shared by these recipes. Skip it if you already have it."
              : source.purchaseFactor < 0.98
                ? `Meals list ${source.edibleForm} weight. Buy the dry amount shown.`
                : "",
        });
      }
    }
  }

  return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function methodText(
  notes: { minutes: number; oven?: string; stovetop?: string; airFryer?: string; microwave?: string; instantPot?: string; ready?: string } | undefined,
  equipment: string[],
  cookTime: CookTime,
  amount: string,
  name: string,
): string {
  if (!notes) return `Cook ${amount} of ${name}, then season it to match the meal names.`;
  const owned = normalizeCookware(equipment);
  const has = (id: string) => owned.includes(id as never);
  const ranked =
    cookTime === "quick"
      ? [
          { needs: undefined, text: notes.ready },
          { needs: "microwave", text: notes.microwave },
          { needs: "skillet", text: notes.stovetop },
          { needs: "pot", text: notes.stovetop },
          { needs: "air-fryer", text: notes.airFryer },
          { needs: "slow-cooker", text: notes.instantPot },
          { needs: "oven", text: notes.oven },
        ]
      : [
          { needs: "oven", text: notes.oven },
          { needs: "skillet", text: notes.stovetop },
          { needs: "pot", text: notes.stovetop },
          { needs: "air-fryer", text: notes.airFryer },
          { needs: "slow-cooker", text: notes.instantPot },
          { needs: "microwave", text: notes.microwave },
          { needs: "rice-cooker", text: notes.instantPot },
          { needs: undefined, text: notes.ready },
        ];
  for (const option of ranked) {
    if (!option.text) continue;
    if (option.needs && !has(option.needs)) continue;
    return fillAmount(option.text, amount, name);
  }
  if (notes.ready) return fillAmount(notes.ready, amount, name);
  if (owned.includes("rice-cooker") && notes.stovetop && /rice|quinoa/.test(name)) {
    return `Rinse and cook ${amount} of ${name} in the rice cooker with its usual water, then season it to match the meal names.`;
  }
  const fallback = notes.microwave || notes.stovetop || notes.oven || notes.airFryer;
  if (!fallback) return `Cook ${amount} of ${name}, then season it.`;
  return `${fillAmount(fallback, amount, name)} Use whichever tool you have.`;
}

function batchSteps(meals: Meal[], answers: Answers): { steps: BatchStep[]; activeMinutes: number } {
  const steps: BatchStep[] = [];
  const proteinTotals = new Map<string, number>();
  const carbTotals = new Map<string, number>();
  const vegTotals = new Map<string, number>();

  for (const meal of meals) {
    for (const ingredient of meal.ingredients) {
      const bucket = ingredient.role === "protein" ? proteinTotals : ingredient.role === "carb" ? carbTotals : ingredient.role === "vegetable" ? vegTotals : null;
      if (!bucket) continue;
      bucket.set(ingredient.id, (bucket.get(ingredient.id) ?? 0) + ingredient.grams);
    }
  }

  const carbSentences: string[] = [];
  let carbMinutes = 0;
  for (const [id, grams] of carbTotals) {
    const ingredient = mustGet(id);
    const amount = purchasePhrase(ingredient, grams);
    carbSentences.push(methodText(CARB_COOK[id], answers.equipment, answers.cookTime, amount, ingredient.shortName));
    carbMinutes = Math.max(carbMinutes, CARB_COOK[id]?.minutes ?? 10);
  }
  if (carbSentences.length) {
    steps.push({
      title: carbTotals.size === 1 ? "Cook the starch" : "Cook the starches",
      detail: carbSentences.join(" "),
    });
  }

  let proteinMinutes = 0;
  for (const [id, grams] of proteinTotals) {
    const ingredient = mustGet(id);
    const amount = purchasePhrase(ingredient, grams);
    const notes = PROTEIN_COOK[id];
    proteinMinutes += notes?.minutes ?? 12;
    steps.push({
      title: `Cook the ${ingredient.shortName}`,
      detail: methodText(notes, answers.equipment, answers.cookTime, amount, ingredient.shortName),
    });
  }

  if (vegTotals.size) {
    const sentences: string[] = [];
    const owned = normalizeCookware(answers.equipment);
    const oven = owned.includes("oven") && answers.cookTime !== "quick";
    for (const [id, grams] of vegTotals) {
      const ingredient = mustGet(id);
      const amount = purchasePhrase(ingredient, grams);
      if (ingredient.id === "cucumber" || ingredient.id === "romaine" || ingredient.id === "tomato") {
        sentences.push(`Rinse ${amount} of ${ingredient.shortName} and portion it fresh. No cooking.`);
      } else if (oven) {
        sentences.push(
          `Toss ${amount} of ${ingredient.shortName} with salt and pepper and roast at 425°F until the edges brown, about 12–20 minutes.`,
        );
      } else if (owned.includes("microwave") && (answers.cookTime === "quick" || !owned.includes("skillet"))) {
        sentences.push(`Microwave ${amount} of ${ingredient.shortName} in a covered bowl with a spoon of water until tender, 3–5 minutes.`);
      } else if (!owned.includes("skillet") && owned.includes("air-fryer")) {
        sentences.push(`Air-fry ${amount} of ${ingredient.shortName} with salt and pepper at 375°F until tender, about 8–12 minutes.`);
      } else if (!owned.includes("skillet") && owned.includes("pot")) {
        sentences.push(`Steam or simmer ${amount} of ${ingredient.shortName} in a covered pot until tender, about 5–8 minutes.`);
      } else {
        sentences.push(
          `Cook ${amount} of ${ingredient.shortName} in a hot skillet with a splash of water and a lid until tender, about 5–8 minutes.`,
        );
      }
    }
    steps.push({
      title: "Cook the vegetables",
      detail: `${sentences.join(" ")} Leave each meal's measured oil off until you portion, so every container gets the same amount.`,
    });
  }

  steps.push({
    title: "Portion the containers",
    detail:
      "Follow the steps on each recipe card. Cook repeated foods in one batch, then portion the grams listed for that meal. The oil goes on at the end so every container matches.",
  });
  steps.push({
    title: "Cool and store",
    detail:
      "Spread the containers so they cool quickly, and refrigerate them within 2 hours. Eat refrigerated meals within 4 days. Freeze anything later than that and thaw it in the fridge, not on the counter.",
  });

  const activeMinutes = Math.max(20, Math.round(carbMinutes + proteinMinutes * 0.65 + 12));
  return { steps, activeMinutes };
}

function assemblePlan(
  meals: Meal[],
  answers: Answers,
  overrides: Record<string, number>,
  dropped: string[],
  adjusted: boolean,
  targets: MacroTargets,
  libraryNote?: string,
): Plan {
  const shopping = buildShopping(meals, overrides);
  const estimatedCost = roundMoney(shopping.reduce((sum, item) => sum + item.cost, 0));
  const budget = budgetForPlan(answers);
  const withinBudget = estimatedCost <= budget + 0.009;
  const { steps, activeMinutes } = batchSteps(meals, answers);
  const warnings: string[] = [];
  if (dropped.length) {
    warnings.push(`Left out ${dropped.join(", ")} because of your restrictions, allergies, or avoid list.`);
  }
  if (libraryNote) warnings.push(libraryNote);
  if (!withinBudget) {
    const over = roundMoney(estimatedCost - budget);
    warnings.push(
      `Even the cheaper version of this plan is about ${over.toFixed(2)} dollars over the budget for these days. Raise the weekly budget, or prep fewer meals.`,
    );
  } else if (adjusted) {
    warnings.push("Some meals shifted to cheaper recipes so the estimated total stays inside your budget.");
  }
  return {
    meals,
    shopping,
    estimatedCost,
    budgetForPlan: budget,
    weeklyBudget: answers.weeklyBudget,
    withinBudget,
    adjustedForBudget: adjusted && withinBudget,
    droppedFoods: dropped,
    batchSteps: steps,
    warnings,
    targets,
    activeMinutes,
  };
}

export function generatePlan(answers: Answers, overrides: Record<string, number> = {}): PlanResult {
  const resolved = resolvePantry(answers);
  if (!resolved.ok) return resolved;
  if (answers.caloriesPerMeal < 300 || answers.caloriesPerMeal > 1200) {
    return { ok: false, reason: "Set calories per meal between 300 and 1,200." };
  }
  if (answers.days < 1 || answers.mealsPerDay < 1) {
    return { ok: false, reason: "Prep at least one meal." };
  }

  const fitting = fittingRecipes(answers, resolved.pantry);
  if (!fitting.length) {
    const beforeCookware = matchingRecipes(answers, resolved.pantry);
    if (beforeCookware.length) {
      const needed = [...new Set(beforeCookware.map((recipe) => describeCookware(recipe.cookware)))].slice(0, 3);
      return {
        ok: false,
        reason: `Your cookware can't make any of the ${beforeCookware.length.toLocaleString("en-US")} recipes that match these foods. Those recipes need things like ${needed.join("; ")}. Add a piece of cookware, or pick foods that work without it, like tuna, bread, or cucumber.`,
      };
    }
    return {
      ok: false,
      reason: answers.easy
        ? "No easy recipes match those proteins and cuisines. Add another protein, or turn Easy off."
        : "No recipes match those proteins, cuisines, and foods. Add another choice and try again.",
    };
  }

  const targets = macroTargets(answers.caloriesPerMeal, answers.goal);
  const oil = fatChoice(answers);
  const meals: Meal[] = [];
  const total = answers.days * answers.mealsPerDay;

  for (let index = 0; index < total; index += 1) {
    const day = Math.floor(index / answers.mealsPerDay) + 1;
    const mealIndex = index % answers.mealsPerDay;
    const recipe = chooseRecipe(fitting, resolved.pantry, answers, index);
    meals.push(
      recipeMeal(
        recipe,
        { day, mealIndex, variant: 0 },
        resolved.pantry,
        answers,
        oil,
        targets,
        overrides,
        "variety",
        index,
      ),
    );
  }

  const fitted = fitToBudget(meals, answers, resolved.pantry, fitting, oil, targets, overrides, budgetForPlan(answers));
  const note =
    fitting.length < FEW_RECIPES
      ? `Only ${fitting.length} recipe${fitting.length === 1 ? "" : "s"} fit your foods and cookware, so some meals may repeat. Adding cookware like a pot, microwave, or rice cooker, or picking more foods, opens up more variety.`
      : undefined;
  return {
    ok: true,
    plan: assemblePlan(fitted.meals, answers, overrides, resolved.pantry.dropped, fitted.adjusted, targets, note),
  };
}

export function repricePlan(plan: Plan, overrides: Record<string, number>): Plan {
  const meals = plan.meals.map((meal) => {
    const ingredients = meal.ingredients.map((ingredient) => ({
      ...ingredient,
      cost: (ingredient.purchaseGrams * unitPrice(ingredient.id, overrides)) / 100,
    }));
    return {
      ...meal,
      ingredients,
      cost: ingredients.reduce((sum, ingredient) => sum + ingredient.cost, 0),
    };
  });
  const shopping = buildShopping(meals, overrides);
  const estimatedCost = roundMoney(shopping.reduce((sum, item) => sum + item.cost, 0));
  const withinBudget = estimatedCost <= plan.budgetForPlan + 0.009;
  const warnings = plan.warnings.filter((warning) => !warning.startsWith("Even the cheaper") && !warning.startsWith("Some meals shifted"));
  if (!withinBudget) {
    const over = roundMoney(estimatedCost - plan.budgetForPlan);
    warnings.push(
      `With these price edits, the estimate is about ${over.toFixed(2)} dollars over the budget for this prep. Rebuild the plan to swap in cheaper foods.`,
    );
  } else if (plan.adjustedForBudget) {
    warnings.push("Some meals shifted to cheaper recipes so the estimated total stays inside your budget.");
  }
  return { ...plan, meals, shopping, estimatedCost, withinBudget, warnings };
}

export function swapMeal(plan: Plan, mealId: string, answers: Answers, overrides: Record<string, number> = {}): PlanResult {
  const resolved = resolvePantry(answers);
  if (!resolved.ok) return resolved;
  const index = plan.meals.findIndex((meal) => meal.id === mealId);
  if (index < 0) return { ok: false, reason: "That meal isn't on this plan." };
  const fitting = fittingRecipes(answers, resolved.pantry).sort((a, b) => a.id.localeCompare(b.id));
  if (fitting.length < 2) return { ok: true, plan, changed: false };

  const current = plan.meals[index];
  const currentIndex = Math.max(0, fitting.findIndex((recipe) => recipe.id === current.recipeId));
  let next = fitting[(currentIndex + 1) % fitting.length];
  if (next.id === current.recipeId) next = fitting[(currentIndex + 2) % fitting.length];
  const targets = plan.targets;
  const oil = fatChoice(answers);
  const replacement = recipeMeal(
    next,
    { day: current.day, mealIndex: current.mealIndex, variant: current.variant + 1 },
    resolved.pantry,
    answers,
    oil,
    targets,
    overrides,
    "variety",
    index,
  );
  const meals = plan.meals.map((meal, mealIndex) => (mealIndex === index ? replacement : meal));
  const stillAdjusted = plan.adjustedForBudget && replacement.recipeId === current.recipeId;
  return {
    ok: true,
    changed: replacement.recipeId !== current.recipeId,
    plan: assemblePlan(meals, answers, overrides, resolved.pantry.dropped, stillAdjusted, targets),
  };
}
