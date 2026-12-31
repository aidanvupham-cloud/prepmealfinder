import type { CuisineId, RecipeAccent } from "../../types";
import type { CookwareNeeds } from "../cookware";

/** How a recipe is cooked. Each method has its own short step list in ../recipes.ts. */
export type CookMethod =
  | "skillet" // frying pan on the stovetop
  | "sheet" // oven + sheet pan
  | "rice" // rice or grain base, protein cooked in a pan
  | "eggs" // egg-based plate
  | "cold" // ready-to-eat protein, sides may be cooked
  | "microwave" // everything in the microwave
  | "airfryer" // air fryer
  | "ricecooker" // rice cooker does the rice and the protein
  | "onepot" // one pot or saucepan on the stove
  | "slowcooker" // slow cooker or Instant Pot
  | "nocook"; // nothing gets heated

export const COOK_METHODS: CookMethod[] = [
  "skillet",
  "sheet",
  "rice",
  "eggs",
  "cold",
  "microwave",
  "airfryer",
  "ricecooker",
  "onepot",
  "slowcooker",
  "nocook",
];

export const CUISINE_IDS: CuisineId[] = [
  "asian",
  "chinese",
  "japanese",
  "korean",
  "thai",
  "mexican",
  "italian",
  "mediterranean",
  "american",
];

/**
 * A hand-written recipe. Only the fields above `cookware` are required;
 * everything after `lead` is optional.
 */
export interface CuratedRecipe {
  /** Unique, lowercase, dashes only, e.g. "miso-salmon-rice". Must not start with "gen-". */
  id: string;
  /** Original dish name, written in your own words. */
  name: string;
  /** One or more cuisine tags. */
  cuisines: CuisineId[];
  /** Ingredient id from src/data/ingredients.ts with kind "protein". */
  proteinId: string;
  /** Ingredient id with kind "carb". */
  carbId: string;
  /** Ingredient id with kind "vegetable". */
  vegetableId: string;
  /** True if any carb the user picked can stand in for carbId. */
  flexCarb: boolean;
  /** True if any vegetable the user picked can stand in for vegetableId. */
  flexVeg: boolean;
  /** Total minutes, roughly. */
  minutes: number;
  /** True if it is a few-step, low-effort recipe. */
  easy: boolean;
  /** Optional shared sauce/seasoning, only added when the user allows "everyday" spices. */
  accent: RecipeAccent | null;
  method: CookMethod;
  /** Optional recipe-specific seasonings per serving. Replaces the default pantry basics and is checked against allergies and foods to avoid. */
  seasonings?: { id: string; grams: number }[];
  /** One original sentence shown as the first step. */
  lead: string;
  /**
   * Cookware needed, as requirement groups. Each group lists alternatives, and
   * the cook needs at least one item from every group.
   * Example: [["skillet"], ["pot", "rice-cooker"]] = a frying pan AND (a pot OR a rice cooker).
   * [] = no cooking needed.
   * Leave it out and it is worked out from the method, protein, and carb.
   */
  cookware?: CookwareNeeds;
  /** Optional full step list in your own words. Use {protein}, {carb}, {veg}, {season} as placeholders. */
  steps?: string[];
  /** Optional link to the video or page this recipe was adapted from. */
  sourceUrl?: string;
  /** Optional creator credit, e.g. a channel name. Shown on the recipe card with sourceUrl. */
  creator?: string;
}
