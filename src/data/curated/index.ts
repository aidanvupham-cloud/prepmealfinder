import type { CuratedRecipe } from "./schema";
import { CURATED_RECIPES } from "./recipes";

/**
 * Every hand-written recipe. To add a new file of recipes, import it here and
 * spread it into this list. See CONTRIBUTING-recipes.md.
 */
export const ALL_CURATED: CuratedRecipe[] = [...CURATED_RECIPES];

export type { CuratedRecipe, CookMethod } from "./schema";
