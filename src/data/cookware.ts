/**
 * Cookware model.
 *
 * A recipe declares its cookware as a list of requirement groups. Each group is
 * a list of alternatives: the cook needs at least one item from every group.
 * An empty list of groups means the recipe needs no cooking at all, so it is
 * always allowed.
 */

export type CookwareId = "skillet" | "pot" | "oven" | "microwave" | "rice-cooker" | "air-fryer" | "slow-cooker";

export type CookwareNeeds = CookwareId[][];

export const COOKWARE_OPTIONS: { id: CookwareId; label: string; detail: string }[] = [
  { id: "skillet", label: "Stovetop + frying pan", detail: "A burner and a skillet or frying pan" },
  { id: "pot", label: "Pot or saucepan", detail: "For boiling rice, pasta, potatoes, or eggs" },
  { id: "microwave", label: "Microwave", detail: "Steam veg, cook rice, or reheat" },
  { id: "oven", label: "Oven + sheet pan", detail: "Roast everything on one tray" },
  { id: "rice-cooker", label: "Rice cooker", detail: "Rice, quinoa, and steamed sides" },
  { id: "air-fryer", label: "Air fryer", detail: "Crisp proteins and potatoes fast" },
  { id: "slow-cooker", label: "Slow cooker / Instant Pot", detail: "Hands-off cooking" },
];

export const COOKWARE_IDS: CookwareId[] = COOKWARE_OPTIONS.map((option) => option.id);

/** Small kitchen default: a pan, a pot, and a microwave. */
export const MINIMAL_KIT: CookwareId[] = ["skillet", "pot", "microwave"];

export const COOKWARE_LABELS: Record<CookwareId, string> = {
  skillet: "frying pan",
  pot: "pot",
  oven: "oven",
  microwave: "microwave",
  "rice-cooker": "rice cooker",
  "air-fryer": "air fryer",
  "slow-cooker": "slow cooker",
};

/**
 * Clean a saved equipment list. Older saves used "stovetop" (a stove, so pan and
 * pot) and "instant-pot". Unknown ids are dropped.
 */
export function normalizeCookware(value: unknown): CookwareId[] {
  if (!Array.isArray(value)) return [...MINIMAL_KIT];
  const out: CookwareId[] = [];
  const add = (id: CookwareId) => {
    if (!out.includes(id)) out.push(id);
  };
  for (const raw of value) {
    if (typeof raw !== "string") continue;
    if (raw === "stovetop") {
      add("skillet");
      add("pot");
    } else if (raw === "instant-pot") {
      add("slow-cooker");
    } else if ((COOKWARE_IDS as string[]).includes(raw)) {
      add(raw as CookwareId);
    }
  }
  return out;
}

export function meetsCookware(needs: CookwareNeeds, owned: readonly string[]): boolean {
  return needs.every((group) => group.some((id) => owned.includes(id)));
}

/** Short human list like "frying pan + pot or rice cooker". */
export function describeCookware(needs: CookwareNeeds): string {
  if (!needs.length) return "no cooking";
  return needs
    .map((group) => {
      const labels = group.map((id) => COOKWARE_LABELS[id]);
      if (labels.length <= 1) return labels[0] ?? "";
      const text = labels.slice(0, -1).join(", ") + " or " + labels[labels.length - 1];
      return needs.length > 1 ? `(${text})` : text;
    })
    .join(" + ");
}

const RAW_VEG = new Set(["cucumber", "romaine", "tomato"]);
const TENDER_RAW_VEG = new Set(["cucumber", "romaine", "tomato", "spinach", "bell-pepper", "carrot"]);

export function vegCanBeRaw(vegId: string, strict: boolean): boolean {
  return strict ? RAW_VEG.has(vegId) : TENDER_RAW_VEG.has(vegId);
}

const RICE_LIKE = new Set(["jasmine-rice", "brown-rice", "quinoa"]);
const POTATOES = new Set(["potato", "sweet-potato"]);

/** Tools that can cook this carb on its own. Empty means it needs no cooking. */
export function carbTools(carbId: string): CookwareId[] {
  if (carbId === "bread" || carbId === "corn-tortilla") return [];
  if (RICE_LIKE.has(carbId)) return ["pot", "rice-cooker", "microwave", "slow-cooker"];
  if (carbId === "oats") return ["microwave", "pot"];
  if (carbId === "couscous") return ["pot", "microwave"];
  if (carbId === "pasta") return ["pot", "microwave"];
  if (POTATOES.has(carbId)) return ["pot", "microwave", "oven", "air-fryer", "slow-cooker"];
  return ["pot", "microwave"];
}

export function isPotato(carbId: string): boolean {
  return POTATOES.has(carbId);
}

export function isRiceLike(carbId: string): boolean {
  return RICE_LIKE.has(carbId);
}

/** Proteins sold ready to eat. */
export const READY_PROTEINS = new Set(["tuna", "cottage-cheese", "chickpeas"]);

/** Proteins that can cook inside a rice cooker (with the rice or steamed). */
export const RICE_COOKER_PROTEINS = new Set(["chicken-breast", "chicken-thigh", "salmon", "shrimp", "tofu", "eggs", "edamame"]);

/** Proteins that suit slow, moist cooking. */
export const SLOW_PROTEINS = new Set([
  "chicken-breast",
  "chicken-thigh",
  "pork-tenderloin",
  "lean-beef",
  "ground-turkey",
  "lentils",
  "chickpeas",
]);

/** Proteins that microwave well. */
export const MICROWAVE_PROTEINS = new Set([
  "chicken-breast",
  "chicken-thigh",
  "ground-turkey",
  "salmon",
  "shrimp",
  "eggs",
  "tofu",
  "edamame",
  "lentils",
  "chickpeas",
]);

/** Proteins that crisp well in an air fryer. */
export const AIR_FRYER_PROTEINS = new Set([
  "chicken-breast",
  "chicken-thigh",
  "salmon",
  "shrimp",
  "tofu",
  "tempeh",
  "pork-tenderloin",
  "chickpeas",
]);

/** Proteins that can simmer in one pot. */
export const ONE_POT_PROTEINS = new Set([
  "ground-pork",
  "chicken-breast",
  "chicken-thigh",
  "ground-turkey",
  "lean-beef",
  "pork-tenderloin",
  "shrimp",
  "lentils",
  "chickpeas",
  "tofu",
  "eggs",
]);
