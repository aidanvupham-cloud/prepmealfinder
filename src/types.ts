export type Goal = "cut" | "maintain" | "bulk";
export type BudgetPreset = "tight" | "moderate" | "flexible" | "custom";
export type CookTime = "quick" | "standard" | "relaxed";
export type ThemeChoice = "light" | "dark" | "system";
export type Phase = "quiz" | "results";

export type StoreSection =
  | "produce"
  | "meat"
  | "seafood"
  | "dairy"
  | "plant"
  | "frozen"
  | "grains"
  | "pantry"
  | "basics";

export type FoodKind = "protein" | "carb" | "vegetable" | "fat" | "pantry";

export type CuisineId =
  | "asian"
  | "chinese"
  | "japanese"
  | "korean"
  | "thai"
  | "mexican"
  | "italian"
  | "mediterranean"
  | "american";

export type SpiceLevel = "minimal" | "everyday";

export type RecipeAccent = "soy" | "chili" | "italian";

export type Restriction = "vegetarian" | "vegan" | "gluten-free" | "dairy-free";

export type Allergy =
  | "fish"
  | "shellfish"
  | "egg"
  | "soy"
  | "dairy"
  | "gluten"
  | "nuts"
  | "peanut"
  | "sesame";

export interface CookNotes {
  minutes: number;
  oven?: string;
  stovetop?: string;
  airFryer?: string;
  microwave?: string;
  instantPot?: string;
  ready?: string;
}

export interface Ingredient {
  id: string;
  name: string;
  shortName: string;
  kind: FoodKind;
  section: StoreSection;
  /** Energy per 100 g of the edible form, in kilocalories. */
  kcal: number;
  /** Protein grams per 100 g edible. */
  protein: number;
  /** Carbohydrate grams per 100 g edible. */
  carbs: number;
  /** Fat grams per 100 g edible. */
  fat: number;
  /**
   * Estimated typical US grocery price in USD per 100 g of the purchase form.
   * Planning figure only — not a live store price.
   */
  pricePer100g: number;
  /** Grams to buy for each gram eaten. Dry rice is about 0.33 of cooked weight. */
  purchaseFactor: number;
  purchaseName: string;
  /** How the edible amount is described on the plate. */
  edibleForm: string;
  aliases: string[];
  tags: string[];
  portion: { min: number; max: number };
  fast: boolean;
}

export interface Answers {
  budgetPreset: BudgetPreset;
  weeklyBudget: number;
  proteins: string[];
  cuisines: CuisineId[];
  /** Few steps: one pan, a sheet pan, or a rice cooker. */
  easy: boolean;
  /** Minimal keeps sauces off the list. Everyday adds one shared accent bottle when a recipe uses it. */
  spiceLevel: SpiceLevel;
  caloriesPerMeal: number;
  mealsPerDay: number;
  days: number;
  carbs: string[];
  vegetables: string[];
  restrictions: Restriction[];
  allergies: Allergy[];
  avoidText: string;
  goal: Goal;
  cookTime: CookTime;
  /** Cookware ids from src/data/cookware.ts. No-cook recipes are always allowed. */
  equipment: string[];
}

export interface MacroTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealIngredient {
  id: string;
  name: string;
  role: FoodKind;
  grams: number;
  edibleForm: string;
  purchaseGrams: number;
  purchaseName: string;
  section: StoreSection;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  cost: number;
}

export interface Meal {
  id: string;
  day: number;
  mealIndex: number;
  slotLabel: string;
  title: string;
  flavor: string;
  recipeId: string;
  cuisines: CuisineId[];
  steps: string[];
  minutes: number;
  easy: boolean;
  proteinId: string;
  carbId: string;
  vegetableId: string;
  ingredients: MealIngredient[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  cost: number;
  cookware?: string;
  featured?: boolean;
  sourceUrl?: string;
  creator?: string;
  /** How many times this slot has been swapped. */
  variant: number;
  note?: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  section: StoreSection;
  purchaseGrams: number;
  cost: number;
  pricePer100g: number;
  edibleNote: string;
}

export interface BatchStep {
  title: string;
  detail: string;
}

export interface Plan {
  meals: Meal[];
  shopping: ShoppingItem[];
  estimatedCost: number;
  budgetForPlan: number;
  weeklyBudget: number;
  withinBudget: boolean;
  adjustedForBudget: boolean;
  droppedFoods: string[];
  batchSteps: BatchStep[];
  warnings: string[];
  targets: MacroTargets;
  activeMinutes: number;
}

export type PlanResult =
  | { ok: true; plan: Plan; changed?: boolean }
  | { ok: false; reason: string };

export interface SavedState {
  answers: Answers;
  step: number;
  phase: Phase;
  plan: Plan | null;
  priceOverrides: Record<string, number>;
  checked: string[];
  theme: ThemeChoice;
  answersKey: string;
}

export const CALORIE_MIN = 300;
export const CALORIE_MAX = 1200;
export const BUDGET_MIN = 1;
export const BUDGET_MAX = 2000;
export const DAY_MIN = 1;
export const DAY_MAX = 14;
export const MEAL_MIN = 1;
export const MEAL_MAX = 6;
export const STEP_COUNT = 8;

export const SECTION_LABELS: Record<StoreSection, string> = {
  basics: "Pantry basics",
  produce: "Produce",
  meat: "Meat",
  seafood: "Seafood",
  dairy: "Dairy & eggs",
  plant: "Plant proteins",
  frozen: "Frozen",
  grains: "Grains & bread",
  pantry: "Pantry",
};

export const SECTION_ORDER: StoreSection[] = [
  "basics",
  "produce",
  "meat",
  "seafood",
  "dairy",
  "plant",
  "frozen",
  "grains",
  "pantry",
];

export const PRESET_BUDGETS: Record<Exclude<BudgetPreset, "custom">, number> = {
  tight: 50,
  moderate: 80,
  flexible: 120,
};

export function defaultAnswers(): Answers {
  return {
    budgetPreset: "moderate",
    weeklyBudget: 80,
    proteins: [],
    cuisines: [],
    easy: false,
    spiceLevel: "minimal",
    caloriesPerMeal: 500,
    mealsPerDay: 3,
    days: 5,
    carbs: [],
    vegetables: [],
    restrictions: [],
    allergies: [],
    avoidText: "",
    goal: "maintain",
    cookTime: "standard",
    equipment: ["skillet", "pot", "microwave"],
  };
}
