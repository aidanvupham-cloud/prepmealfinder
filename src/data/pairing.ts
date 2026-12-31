import type { CuisineId } from "../types";
import type { CookMethod } from "./curated/schema";

/**
 * Coherence rules for generated recipes: which proteins go with which carbs,
 * vegetables, methods, and cuisines, and which carbs suit which cuisines.
 * Hand-written recipes are not filtered by these rules.
 */

const ASIAN: CuisineId[] = ["asian", "chinese", "japanese", "korean", "thai"];

export interface ProteinProfile {
  /** Name used in generated titles. */
  label: string;
  carbs: string[];
  /** Vegetables to leave out for this protein. Empty means any vegetable that suits the cuisine. */
  skipVeg: string[];
  methods: CookMethod[];
  cuisines: CuisineId[];
}

const RICES = ["jasmine-rice", "brown-rice", "quinoa"];

export const PROTEIN_PROFILES: Record<string, ProteinProfile> = {
  "chicken-breast": {
    label: "chicken",
    carbs: [...RICES, "pasta", "potato", "sweet-potato", "couscous", "corn-tortilla"],
    skipVeg: [],
    methods: ["skillet", "sheet", "rice", "microwave", "airfryer", "ricecooker", "onepot", "slowcooker"],
    cuisines: [...ASIAN, "mexican", "italian", "mediterranean", "american"],
  },
  "chicken-thigh": {
    label: "chicken thigh",
    carbs: [...RICES, "pasta", "potato", "sweet-potato", "couscous", "corn-tortilla"],
    skipVeg: [],
    methods: ["skillet", "sheet", "rice", "microwave", "airfryer", "ricecooker", "onepot", "slowcooker"],
    cuisines: [...ASIAN, "mexican", "italian", "mediterranean", "american"],
  },
  "ground-turkey": {
    label: "turkey",
    carbs: [...RICES, "pasta", "potato", "sweet-potato", "corn-tortilla"],
    skipVeg: ["cucumber", "romaine", "asparagus"],
    methods: ["skillet", "rice", "microwave", "onepot", "slowcooker"],
    cuisines: ["asian", "korean", "thai", "mexican", "italian", "mediterranean", "american"],
  },
  "lean-beef": {
    label: "beef",
    carbs: [...RICES, "pasta", "potato", "sweet-potato", "corn-tortilla"],
    skipVeg: ["cucumber", "romaine", "asparagus"],
    methods: ["skillet", "rice", "onepot", "slowcooker"],
    cuisines: ["asian", "chinese", "korean", "thai", "mexican", "italian", "american"],
  },
  salmon: {
    label: "salmon",
    carbs: [...RICES, "potato", "sweet-potato", "couscous", "pasta"],
    skipVeg: ["romaine", "mushroom"],
    methods: ["skillet", "sheet", "rice", "microwave", "airfryer", "ricecooker"],
    cuisines: [...ASIAN, "italian", "mediterranean", "american"],
  },
  shrimp: {
    label: "shrimp",
    carbs: [...RICES, "pasta", "couscous", "corn-tortilla"],
    skipVeg: ["romaine", "kale"],
    methods: ["skillet", "sheet", "rice", "microwave", "airfryer", "ricecooker", "onepot"],
    cuisines: [...ASIAN, "mexican", "italian", "mediterranean", "american"],
  },
  eggs: {
    label: "egg",
    carbs: [...RICES, "oats", "potato", "sweet-potato", "bread", "corn-tortilla", "pasta"],
    skipVeg: ["romaine"],
    methods: ["eggs", "skillet", "microwave", "ricecooker"],
    cuisines: [...ASIAN, "mexican", "italian", "mediterranean", "american"],
  },
  tofu: {
    label: "tofu",
    carbs: [...RICES, "pasta", "couscous", "corn-tortilla"],
    skipVeg: ["romaine"],
    methods: ["skillet", "sheet", "rice", "microwave", "airfryer", "ricecooker", "onepot"],
    cuisines: [...ASIAN, "american"],
  },
  tuna: {
    label: "tuna",
    carbs: [...RICES, "pasta", "potato", "bread", "couscous", "corn-tortilla"],
    skipVeg: ["mushroom", "asparagus", "kale", "cauliflower", "zucchini"],
    methods: ["cold", "nocook"],
    cuisines: ["asian", "japanese", "korean", "mexican", "italian", "mediterranean", "american"],
  },
  "pork-tenderloin": {
    label: "pork",
    carbs: [...RICES, "potato", "sweet-potato", "couscous", "corn-tortilla"],
    skipVeg: ["romaine", "cucumber"],
    methods: ["skillet", "sheet", "rice", "airfryer", "onepot", "slowcooker"],
    cuisines: [...ASIAN, "mexican", "mediterranean", "american"],
  },
  tempeh: {
    label: "tempeh",
    carbs: [...RICES, "potato", "corn-tortilla"],
    skipVeg: ["romaine", "cucumber", "tomato"],
    methods: ["skillet", "sheet", "rice", "airfryer"],
    cuisines: [...ASIAN, "mexican", "american"],
  },
  edamame: {
    label: "edamame",
    carbs: [...RICES, "couscous"],
    skipVeg: ["romaine", "asparagus", "zucchini", "kale"],
    methods: ["rice", "microwave", "ricecooker", "cold"],
    cuisines: ASIAN,
  },
  lentils: {
    label: "lentil",
    carbs: [...RICES, "potato", "sweet-potato", "couscous"],
    skipVeg: ["romaine", "cucumber"],
    methods: ["skillet", "rice", "microwave", "onepot", "slowcooker"],
    cuisines: ["asian", "mexican", "italian", "mediterranean", "american"],
  },
  chickpeas: {
    label: "chickpea",
    carbs: [...RICES, "pasta", "couscous", "potato", "sweet-potato", "corn-tortilla"],
    skipVeg: ["romaine"],
    methods: ["skillet", "sheet", "rice", "cold", "microwave", "airfryer", "onepot", "slowcooker"],
    cuisines: ["mexican", "italian", "mediterranean", "american"],
  },
  "cottage-cheese": {
    label: "cottage cheese",
    carbs: ["potato", "sweet-potato", "oats", "bread", "quinoa"],
    skipVeg: [],
    methods: ["cold", "nocook"],
    cuisines: ["mediterranean", "american"],
  },
};

PROTEIN_PROFILES["cottage-cheese"].skipVeg = [
  "broccoli",
  "frozen-broccoli",
  "zucchini",
  "green-bean",
  "asparagus",
  "kale",
  "cauliflower",
  "cabbage",
  "mushroom",
  "snap-pea",
];

/** Vegetables that fit each cuisine. */
export const CUISINE_VEG: Record<CuisineId, string[]> = {
  asian: ["broccoli", "frozen-broccoli", "spinach", "bell-pepper", "carrot", "cabbage", "mushroom", "snap-pea", "cucumber", "green-bean", "zucchini", "cauliflower"],
  chinese: ["broccoli", "frozen-broccoli", "bell-pepper", "carrot", "cabbage", "mushroom", "snap-pea", "green-bean", "spinach", "cauliflower"],
  japanese: ["broccoli", "frozen-broccoli", "spinach", "carrot", "cabbage", "mushroom", "cucumber", "snap-pea", "green-bean"],
  korean: ["cabbage", "carrot", "spinach", "cucumber", "mushroom", "broccoli", "frozen-broccoli", "zucchini", "snap-pea", "kale", "bell-pepper"],
  thai: ["bell-pepper", "snap-pea", "carrot", "cabbage", "broccoli", "frozen-broccoli", "mushroom", "zucchini", "cucumber", "green-bean"],
  mexican: ["bell-pepper", "zucchini", "spinach", "tomato", "cabbage", "romaine", "mushroom"],
  italian: ["tomato", "spinach", "zucchini", "mushroom", "broccoli", "frozen-broccoli", "bell-pepper", "asparagus", "kale", "cauliflower"],
  mediterranean: ["tomato", "cucumber", "zucchini", "spinach", "bell-pepper", "asparagus", "green-bean", "kale", "cauliflower", "romaine", "carrot"],
  american: ["broccoli", "frozen-broccoli", "green-bean", "carrot", "cabbage", "mushroom", "bell-pepper", "cauliflower", "spinach", "zucchini", "asparagus", "kale"],
};

/** Carbs that fit each cuisine. */
export const CUISINE_CARB: Record<CuisineId, string[]> = {
  asian: [...RICES, "couscous"],
  chinese: ["jasmine-rice", "brown-rice"],
  japanese: ["jasmine-rice", "brown-rice"],
  korean: ["jasmine-rice", "brown-rice", "sweet-potato"],
  thai: ["jasmine-rice", "brown-rice"],
  mexican: ["jasmine-rice", "brown-rice", "corn-tortilla", "quinoa", "sweet-potato", "potato"],
  italian: ["pasta", "quinoa", "potato", "couscous", "bread"],
  mediterranean: ["couscous", "quinoa", "potato", "jasmine-rice", "bread", "pasta", "sweet-potato"],
  american: ["potato", "sweet-potato", "brown-rice", "jasmine-rice", "bread", "oats", "quinoa", "pasta"],
};

/** Which carbs each method can handle. Missing method means any carb that passes the other rules. */
export const METHOD_CARB: Partial<Record<CookMethod, string[]>> = {
  ricecooker: ["jasmine-rice", "brown-rice", "quinoa"],
  slowcooker: ["jasmine-rice", "brown-rice", "quinoa", "potato", "sweet-potato"],
  onepot: ["jasmine-rice", "brown-rice", "quinoa", "pasta", "potato", "sweet-potato", "couscous"],
  nocook: ["bread", "corn-tortilla"],
  sheet: [...RICES, "potato", "sweet-potato", "couscous", "pasta", "quinoa"],
  airfryer: [...RICES, "potato", "sweet-potato", "couscous"],
};

/** Proteins whose "cold" versions still need the vegetable to be raw-friendly. */
export function pairingOk(proteinId: string, carbId: string, vegId: string, method: CookMethod, cuisine: CuisineId): boolean {
  const profile = PROTEIN_PROFILES[proteinId];
  if (!profile) return false;
  if (!profile.carbs.includes(carbId)) return false;
  if (!profile.methods.includes(method)) return false;
  if (!profile.cuisines.includes(cuisine)) return false;
  if (profile.skipVeg.includes(vegId)) return false;
  if (!CUISINE_VEG[cuisine].includes(vegId)) return false;
  if (!CUISINE_CARB[cuisine].includes(carbId)) return false;
  const methodCarbs = METHOD_CARB[method];
  if (methodCarbs && !methodCarbs.includes(carbId)) return false;
  // Oats are a breakfast bowl: only eggs or cottage cheese.
  if (carbId === "oats" && proteinId !== "eggs" && proteinId !== "cottage-cheese") return false;
  // Bread only works as toast or a sandwich-style plate.
  if (carbId === "bread" && !["eggs", "tuna", "cottage-cheese"].includes(proteinId)) return false;
  if (carbId === "bread" && !["cold", "nocook", "eggs", "skillet"].includes(method)) return false;
  // The "rice bowl" method is for grains, not pasta, potatoes, or bread.
  if (method === "rice" && !["jasmine-rice", "brown-rice", "quinoa", "couscous"].includes(carbId)) return false;
  // Tortillas are warmed, not roasted or simmered.
  if (carbId === "corn-tortilla" && ["sheet", "slowcooker", "onepot"].includes(method)) return false;
  // Pasta with eggs only as a skillet or microwave plate.
  if (proteinId === "eggs" && carbId === "pasta" && !["skillet", "microwave"].includes(method)) return false;
  // No-cook plates need vegetables that are good raw.
  if (method === "nocook" && !["cucumber", "romaine", "tomato", "spinach", "bell-pepper", "carrot"].includes(vegId)) return false;
  // Cottage cheese with oats is a breakfast bowl; keep the veg fresh.
  if (proteinId === "cottage-cheese" && !["cucumber", "tomato", "spinach", "bell-pepper", "carrot", "romaine"].includes(vegId)) return false;
  return true;
}
