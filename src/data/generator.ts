import type { CuisineId, RecipeAccent } from "../types";
import {
  AIR_FRYER_PROTEINS,
  carbTools,
  isPotato,
  isRiceLike,
  MICROWAVE_PROTEINS,
  ONE_POT_PROTEINS,
  READY_PROTEINS,
  RICE_COOKER_PROTEINS,
  SLOW_PROTEINS,
  vegCanBeRaw,
  type CookwareId,
  type CookwareNeeds,
} from "./cookware";
import { COOK_METHODS, type CookMethod } from "./curated/schema";
import { pairingOk, PROTEIN_PROFILES } from "./pairing";
import type { Recipe } from "./recipes";

/**
 * Builds original recipes by combining proteins x carbs x vegetables x methods x
 * cuisine flavors, keeping only combinations that pass the pairing rules.
 * Everything is deterministic: the same code always yields the same list.
 */

const PROTEIN_ORDER = Object.keys(PROTEIN_PROFILES);
const CARB_ORDER = [
  "jasmine-rice",
  "brown-rice",
  "quinoa",
  "oats",
  "pasta",
  "potato",
  "sweet-potato",
  "bread",
  "couscous",
  "corn-tortilla",
];
const VEG_ORDER = [
  "broccoli",
  "frozen-broccoli",
  "spinach",
  "bell-pepper",
  "zucchini",
  "carrot",
  "green-bean",
  "asparagus",
  "kale",
  "cucumber",
  "cauliflower",
  "cabbage",
  "tomato",
  "mushroom",
  "romaine",
  "snap-pea",
];

const CARB_LABEL: Record<string, string> = {
  "jasmine-rice": "rice",
  "brown-rice": "brown rice",
  quinoa: "quinoa",
  oats: "oats",
  pasta: "pasta",
  potato: "potatoes",
  "sweet-potato": "sweet potatoes",
  bread: "toast",
  couscous: "couscous",
  "corn-tortilla": "tortillas",
};

const VEG_LABEL: Record<string, string> = {
  broccoli: "broccoli",
  "frozen-broccoli": "broccoli",
  spinach: "spinach",
  "bell-pepper": "peppers",
  zucchini: "zucchini",
  carrot: "carrots",
  "green-bean": "green beans",
  asparagus: "asparagus",
  kale: "kale",
  cucumber: "cucumber",
  cauliflower: "cauliflower",
  cabbage: "cabbage",
  tomato: "tomatoes",
  mushroom: "mushrooms",
  romaine: "romaine",
  "snap-pea": "snap peas",
};

interface Flavor {
  cuisine: CuisineId;
  key: string;
  /** Adjective placed before the protein in the name. */
  adjective: string;
  accent: RecipeAccent | null;
}

/** Two original flavor accents per cuisine, one plain and one with the shared sauce when spices are allowed. */
export const FLAVORS: Flavor[] = [
  { cuisine: "asian", key: "garlic", adjective: "garlic", accent: null },
  { cuisine: "asian", key: "soy", adjective: "soy-garlic", accent: "soy" },
  { cuisine: "chinese", key: "ginger", adjective: "ginger-scallion", accent: null },
  { cuisine: "chinese", key: "soy", adjective: "soy-ginger", accent: "soy" },
  { cuisine: "japanese", key: "sesame", adjective: "sesame", accent: null },
  { cuisine: "japanese", key: "soy", adjective: "soy-sesame", accent: "soy" },
  { cuisine: "korean", key: "garlic", adjective: "garlic-pepper", accent: null },
  { cuisine: "korean", key: "soy", adjective: "soy-chili", accent: "soy" },
  { cuisine: "thai", key: "lime", adjective: "lime-pepper", accent: null },
  { cuisine: "thai", key: "chili", adjective: "chili-lime", accent: "chili" },
  { cuisine: "mexican", key: "cumin", adjective: "cumin", accent: null },
  { cuisine: "mexican", key: "chili", adjective: "chili-lime", accent: "chili" },
  { cuisine: "italian", key: "garlic", adjective: "garlic-herb", accent: null },
  { cuisine: "italian", key: "herb", adjective: "Italian herb", accent: "italian" },
  { cuisine: "mediterranean", key: "lemon", adjective: "lemon-garlic", accent: null },
  { cuisine: "mediterranean", key: "herb", adjective: "oregano", accent: "italian" },
  { cuisine: "american", key: "pepper", adjective: "salt-and-pepper", accent: null },
  { cuisine: "american", key: "bbq", adjective: "smoky", accent: null },
];

const METHOD_WORD: Record<CookMethod, string> = {
  skillet: "skillet",
  sheet: "sheet-pan",
  rice: "rice bowl",
  eggs: "egg plate",
  cold: "cold bowl",
  microwave: "microwave",
  airfryer: "air-fryer",
  ricecooker: "rice-cooker",
  onepot: "one-pot",
  slowcooker: "slow-cooker",
  nocook: "no-cook",
};

const METHOD_MINUTES: Record<CookMethod, number> = {
  skillet: 25,
  sheet: 35,
  rice: 30,
  eggs: 20,
  cold: 15,
  microwave: 15,
  airfryer: 25,
  ricecooker: 35,
  onepot: 30,
  slowcooker: 40,
  nocook: 10,
};

const LEADS: Record<CookMethod, string[]> = {
  skillet: [
    "Keep the heat at medium so the {protein} browns without drying out.",
    "Cut the {protein} into even pieces so it finishes at the same time as the {veg}.",
    "One pan does the work here; wipe it out only if bits start to burn.",
  ],
  sheet: [
    "Spread everything in one layer so it roasts instead of steaming.",
    "Cut the {carb} small if it shares the tray, so it is done when the {protein} is.",
    "Line the sheet so cleanup stays quick.",
  ],
  rice: [
    "Start the {carb} first, since it takes the longest.",
    "Slice the {protein} thin so it cooks quickly and stays tender.",
    "Build each container with {carb} on the bottom and the {protein} on top.",
  ],
  eggs: [
    "Boiled eggs keep longest; scrambled eggs taste best eaten within a couple of days.",
    "Salt the eggs lightly, since the {season} goes on at the end.",
    "Let the eggs cool before the lid goes on so the container does not sweat.",
  ],
  cold: [
    "This one is mostly assembly, so it is a good choice for a busy night.",
    "Keep the {veg} dry after rinsing so the bowl stays crisp.",
    "Pack the {protein} apart from the {veg} if you want it crunchy later.",
  ],
  microwave: [
    "Use a microwave-safe dish with a lid or a loose cover so nothing dries out.",
    "Stir halfway through so the {protein} cooks evenly.",
    "Let it stand for a minute after cooking; it keeps cooking off the heat.",
  ],
  airfryer: [
    "Leave space between pieces so the air can crisp them.",
    "Shake the basket halfway so the {protein} browns on every side.",
    "A light coat of the oil from the card helps the edges crisp.",
  ],
  ricecooker: [
    "The rice cooker handles the {carb} and the {protein}, so there is little to watch.",
    "Lay the {protein} on top of the rice so it steams gently.",
    "Let the cooker rest on warm for 5 minutes before opening.",
  ],
  onepot: [
    "Everything simmers in one pot, so there is only one dish to wash.",
    "Keep the simmer gentle so the {carb} does not stick to the bottom.",
    "Add the {veg} near the end so it keeps some bite.",
  ],
  slowcooker: [
    "This one cooks while you do something else.",
    "Keep the lid on; every peek adds time.",
    "Shred or slice the {protein} once it is tender.",
  ],
  nocook: [
    "Nothing here needs heat, so it comes together in minutes.",
    "Use ready-to-eat {protein} and keep it cold until you eat.",
    "Assemble the night before, but add the {veg} the day you eat if it wilts.",
  ],
};

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function joinGroups(groups: CookwareNeeds): CookwareNeeds {
  // Merge duplicate groups so requirements stay short.
  const seen = new Set<string>();
  const out: CookwareNeeds = [];
  for (const group of groups) {
    if (!group.length) continue;
    const key = [...group].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([...group]);
  }
  return out;
}

const HEAT: CookwareId[] = ["skillet", "pot", "oven", "microwave", "rice-cooker", "air-fryer", "slow-cooker"];

/** Cookware for cooking a carb as a side, given the tool already used by the method. */
function sideCarbGroup(carbId: string, method: CookMethod): CookwareId[] {
  const tools = carbTools(carbId);
  if (!tools.length) return [];
  if (method === "skillet" && isPotato(carbId)) return [...tools, "skillet"];
  return tools;
}

/**
 * Work out the cookware a recipe needs from its method, protein, and carb.
 * Used for generated recipes and for hand-written ones that do not list cookware.
 */
export function inferCookware(method: CookMethod, proteinId: string, carbId: string, vegId: string): CookwareNeeds {
  const groups: CookwareNeeds = [];
  const ready = READY_PROTEINS.has(proteinId);
  const carbSide = () => {
    const group = sideCarbGroup(carbId, method);
    if (group.length) groups.push(group);
  };

  switch (method) {
    case "skillet":
      groups.push(["skillet"]);
      if (!(isPotato(carbId) )) carbSide();
      break;
    case "sheet":
      groups.push(["oven"]);
      if (!isPotato(carbId)) carbSide();
      break;
    case "rice":
      if (proteinId === "edamame") groups.push(["skillet", "microwave", "pot"]);
      else if (!ready) groups.push(["skillet"]);
      carbSide();
      break;
    case "eggs":
      groups.push(["skillet", "pot", "microwave"]);
      carbSide();
      break;
    case "cold":
      carbSide();
      if (!ready) groups.push(["microwave", "pot", "skillet"]);
      else if (!vegCanBeRaw(vegId, false)) groups.push(HEAT.filter((tool) => tool !== "slow-cooker"));
      break;
    case "microwave":
      groups.push(["microwave"]);
      if (carbTools(carbId).length && !carbTools(carbId).includes("microwave")) carbSide();
      break;
    case "airfryer":
      groups.push(["air-fryer"]);
      if (!isPotato(carbId)) carbSide();
      break;
    case "ricecooker":
      groups.push(["rice-cooker"]);
      break;
    case "onepot":
      groups.push(["pot"]);
      break;
    case "slowcooker":
      groups.push(["slow-cooker"]);
      if (!isRiceLike(carbId) && !isPotato(carbId)) carbSide();
      break;
    case "nocook":
      break;
  }
  return joinGroups(groups);
}

/** Whether a protein can be cooked by this method at all (used by tests and generation). */
export function methodSuitsProtein(method: CookMethod, proteinId: string): boolean {
  if (method === "microwave") return MICROWAVE_PROTEINS.has(proteinId);
  if (method === "airfryer") return AIR_FRYER_PROTEINS.has(proteinId);
  if (method === "ricecooker") return RICE_COOKER_PROTEINS.has(proteinId);
  if (method === "slowcooker") return SLOW_PROTEINS.has(proteinId);
  if (method === "onepot") return ONE_POT_PROTEINS.has(proteinId);
  if (method === "nocook") return READY_PROTEINS.has(proteinId);
  return true;
}

function titleFor(method: CookMethod, flavor: Flavor, proteinId: string, carbId: string, vegId: string): string {
  const protein = PROTEIN_PROFILES[proteinId].label;
  const carb = CARB_LABEL[carbId];
  const veg = VEG_LABEL[vegId];
  const adj = flavor.adjective;
  const base = `${adj} ${protein}`;
  switch (method) {
    case "skillet":
      return `${cap(base)} skillet with ${carb} and ${veg}`;
    case "sheet":
      return `Sheet-pan ${base} with ${carb} and ${veg}`;
    case "rice":
      return `${cap(base)} ${carb} bowl with ${veg}`;
    case "eggs":
      return `${cap(adj)} egg plate with ${carb} and ${veg}`;
    case "cold":
      return `Cold ${base} bowl with ${carb} and ${veg}`;
    case "microwave":
      return `Microwave ${base} with ${carb} and ${veg}`;
    case "airfryer":
      return `Air-fryer ${base} with ${carb} and ${veg}`;
    case "ricecooker":
      return `Rice-cooker ${base} with ${carb} and ${veg}`;
    case "onepot":
      return `One-pot ${base} with ${carb} and ${veg}`;
    case "slowcooker":
      return `Slow-cooker ${base} with ${carb} and ${veg}`;
    case "nocook":
      return `No-cook ${base} with ${carb} and ${veg}`;
  }
}

function buildGenerated(): Recipe[] {
  const out: Recipe[] = [];
  const names = new Set<string>();
  for (const proteinId of PROTEIN_ORDER) {
    for (const carbId of CARB_ORDER) {
      for (const vegId of VEG_ORDER) {
        for (const method of COOK_METHODS) {
          if (!methodSuitsProtein(method, proteinId)) continue;
          for (const flavor of FLAVORS) {
            if (!pairingOk(proteinId, carbId, vegId, method, flavor.cuisine)) continue;
            const id = `gen-${proteinId}-${carbId}-${vegId}-${method}-${flavor.cuisine}-${flavor.key}`;
            let name = titleFor(method, flavor, proteinId, carbId, vegId);
            if (names.has(name)) name = `${name} (${flavor.cuisine === "american" ? "American" : cap(flavor.cuisine)} style)`;
            if (names.has(name)) continue;
            names.add(name);
            const leads = LEADS[method];
            const lead = leads[hash(id) % leads.length];
            out.push({
              id,
              name,
              cuisines: flavor.cuisine === "asian" ? ["asian"] : ASIAN_SET.has(flavor.cuisine) ? [flavor.cuisine, "asian"] : [flavor.cuisine],
              proteinId,
              carbId,
              vegetableId: vegId,
              flexCarb: false,
              flexVeg: false,
              minutes: METHOD_MINUTES[method] + (carbId === "brown-rice" ? 15 : 0),
              easy: true,
              accent: flavor.accent,
              method,
              lead,
              cookware: inferCookware(method, proteinId, carbId, vegId),
              featured: false,
            });
          }
        }
      }
    }
  }
  return out;
}

const ASIAN_SET = new Set<CuisineId>(["chinese", "japanese", "korean", "thai"]);

let cache: Recipe[] | null = null;

/** Generated recipes, built once on first use. */
export function generatedRecipes(): Recipe[] {
  if (!cache) cache = buildGenerated();
  return cache;
}

export { METHOD_WORD };
