import type { CuisineId, RecipeAccent } from "../types";
import { meetsCookware, type CookwareNeeds } from "./cookware";
import { ALL_CURATED } from "./curated";
import type { CookMethod, CuratedRecipe } from "./curated/schema";
import { generatedRecipes, inferCookware } from "./generator";

export type { CookMethod } from "./curated/schema";

export interface Recipe {
  id: string;
  name: string;
  cuisines: CuisineId[];
  proteinId: string;
  carbId: string;
  vegetableId: string;
  /** Any selected starch can stand in for the preferred one. */
  flexCarb: boolean;
  /** Any selected vegetable can stand in. */
  flexVeg: boolean;
  minutes: number;
  easy: boolean;
  /** Used only when the spice setting is "everyday". Minimal plans skip this. */
  accent: RecipeAccent | null;
  method: CookMethod;
  /** Optional recipe-specific seasonings per serving. Replaces the default pantry basics and is checked against allergies and foods to avoid. */
  seasonings?: { id: string; grams: number }[];
  /** One original line so the card is specific to this dish. */
  lead: string;
  /** Requirement groups: at least one item from every group. Empty = no cooking. */
  cookware: CookwareNeeds;
  /** True for hand-written recipes. */
  featured: boolean;
  steps?: string[];
  sourceUrl?: string;
  creator?: string;
}

const ASIAN_FAMILY: CuisineId[] = ["asian", "chinese", "japanese", "korean", "thai"];

export const CUISINE_OPTIONS: { id: CuisineId; label: string }[] = [
  { id: "asian", label: "Asian" },
  { id: "chinese", label: "Chinese" },
  { id: "japanese", label: "Japanese" },
  { id: "korean", label: "Korean" },
  { id: "thai", label: "Thai" },
  { id: "mexican", label: "Mexican" },
  { id: "italian", label: "Italian" },
  { id: "mediterranean", label: "Mediterranean" },
  { id: "american", label: "American / BBQ" },
];

export function cuisineMatches(recipe: Recipe, selected: CuisineId[]): boolean {
  if (!selected.length) return true;
  return recipe.cuisines.some((tag) => {
    if (selected.includes(tag)) return true;
    return tag !== "asian" && selected.includes("asian") && ASIAN_FAMILY.includes(tag);
  });
}

export function cuisineLabel(cuisines: CuisineId[]): string {
  const specific = cuisines.find((cuisine) => cuisine !== "asian");
  return CUISINE_OPTIONS.find((option) => option.id === (specific ?? cuisines[0]))?.label ?? "Home cooking";
}

const METHOD_STEPS: Record<CookMethod, string[]> = {
  skillet: [
    "Cook the {protein} in a wide skillet over medium heat until done in the center. Set it aside.",
    "In the same skillet, cook the {veg} with a splash of water until just tender.",
    "Add the {carb}. Toss with {season}, then portion. Spoon the oil from the card onto each container.",
  ],
  sheet: [
    "Heat the oven to 425°F.",
    "Toss the {protein} and {veg} with {season}. Use a spoon of the oil so the sheet does not stick.",
    "Roast on one sheet until the {protein} is cooked through. Portion with the {carb} and the rest of the oil.",
  ],
  rice: [
    "Start the {carb}. If it is rice, rinse it first and cook it in a pot or rice cooker.",
    "Cook the {protein} in one pan until done, then add the {veg} with a splash of water.",
    "Season with {season}. Portion the {protein}, {carb}, and {veg}, then add the oil from the card.",
  ],
  eggs: [
    "Cook the eggs the way you like them for the week: a 10-minute boil and an ice bath, or a quick scramble.",
    "Cook the {carb}, and warm the {veg} in a covered pan with a spoon of water.",
    "Season with {season}. Pack the eggs, {carb}, and {veg}, then add the oil from the card.",
  ],
  cold: [
    "Drain the {protein} if it is canned. No cooking for the protein.",
    "Cook the {carb}. Leave the {veg} raw if it is tender, or warm it for a minute.",
    "Toss with {season}, portion, and add the oil from the card.",
  ],
  microwave: [
    "Put the {protein} in a microwave-safe dish with the {veg} and a spoon of water. Cover loosely.",
    "Microwave in 2-minute bursts, stirring between them, until the {protein} is cooked through.",
    "Cook the {carb} in the microwave too, or use leftovers. Season with {season}, portion, and add the oil from the card.",
  ],
  airfryer: [
    "Season the {protein} with {season} and set the air fryer to 380°F.",
    "Air-fry the {protein} until cooked through, shaking the basket halfway. Cook the {veg} for the last few minutes.",
    "Cook the {carb}. Portion everything and add the oil from the card.",
  ],
  ricecooker: [
    "Rinse the {carb} and add it to the rice cooker with its usual water.",
    "Lay the {protein} and {veg} on top, close the lid, and start the cooker.",
    "When it switches to warm, rest 5 minutes, fluff, and season with {season}. Portion and add the oil from the card.",
  ],
  onepot: [
    "Brown the {protein} in a pot if you like, then add the {carb} and enough water to cook it.",
    "Cover and simmer gently until the {carb} is tender and the {protein} is cooked through.",
    "Stir in the {veg} for the last few minutes. Season with {season}, portion, and add the oil from the card.",
  ],
  slowcooker: [
    "Put the {protein}, {carb}, and a little water or broth in the slow cooker.",
    "Cook on low for 4–6 hours or high for 2–3 hours, until the {protein} is tender and cooked through.",
    "Stir in the {veg} for the last 20 minutes. Season with {season}, portion, and add the oil from the card.",
  ],
  nocook: [
    "No cooking needed. Drain the {protein} if it is canned.",
    "Rinse and chop the {veg}. Portion the {carb} as it is.",
    "Season with {season}, assemble, and keep cold until you eat.",
  ],
};

export function recipeSteps(recipe: Recipe, season: string): string[] {
  const body = recipe.steps?.length ? recipe.steps : METHOD_STEPS[recipe.method];
  return [recipe.lead, ...body].map((step) => step.replaceAll("{season}", season));
}

export function methodLabel(method: CookMethod): string {
  const labels: Record<CookMethod, string> = {
    skillet: "Skillet",
    sheet: "Sheet pan",
    rice: "Rice bowl",
    eggs: "Eggs",
    cold: "Cold",
    microwave: "Microwave",
    airfryer: "Air fryer",
    ricecooker: "Rice cooker",
    onepot: "One pot",
    slowcooker: "Slow cooker",
    nocook: "No-cook",
  };
  return labels[method];
}

function fromCurated(recipe: CuratedRecipe): Recipe {
  return {
    ...recipe,
    cookware: recipe.cookware ?? inferCookware(recipe.method, recipe.proteinId, recipe.carbId, recipe.vegetableId),
    featured: true,
  };
}

let cache: Recipe[] | null = null;
let byId: Map<string, Recipe> | null = null;

/** Hand-written featured recipes first, then the generated library. Built once, on first use. */
export function allRecipes(): Recipe[] {
  if (!cache) {
    const curated = ALL_CURATED.map(fromCurated);
    const taken = new Set(curated.map((recipe) => recipe.id));
    cache = [...curated, ...generatedRecipes().filter((recipe) => !taken.has(recipe.id))];
    byId = new Map(cache.map((recipe) => [recipe.id, recipe]));
  }
  return cache;
}

export function curatedRecipes(): Recipe[] {
  return allRecipes().filter((recipe) => recipe.featured);
}

export function getRecipe(id: string): Recipe | undefined {
  allRecipes();
  return byId?.get(id);
}

export function recipeFitsCookware(recipe: Recipe, owned: readonly string[]): boolean {
  return meetsCookware(recipe.cookware, owned);
}
