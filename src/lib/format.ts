import type { Ingredient, MealIngredient, Plan, ShoppingItem, StoreSection } from "../types";
import { SECTION_LABELS, SECTION_ORDER } from "../types";

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatGrams(grams: number): string {
  return `${Math.round(grams).toLocaleString("en-US")} g`;
}

export function formatMacro(grams: number): string {
  return `${Math.round(grams)}g`;
}

export function formatMealAmount(ingredient: MealIngredient): string {
  const grams = Math.round(ingredient.grams);
  if (ingredient.id === "eggs") {
    const count = Math.max(1, Math.round(ingredient.grams / 50));
    return `${count} egg${count === 1 ? "" : "s"} (${grams} g)`;
  }
  if (ingredient.id === "olive-oil") {
    const tsp = ingredient.grams / 4.5;
    const tspLabel = tsp >= 0.75 ? `about ${tsp < 1.25 ? "1" : tsp.toFixed(1)} tsp` : "a small drizzle";
    return `${grams} g (${tspLabel})`;
  }
  const form = ingredient.edibleForm ? ` ${ingredient.edibleForm}` : "";
  return `${grams} g${form}`;
}

export function formatBuyAmount(item: ShoppingItem): string {
  if (item.id === "spice-kit") return "For this prep, if you need to buy them";
  const grams = Math.max(1, Math.ceil(item.purchaseGrams));
  if (item.id === "eggs") {
    const count = Math.max(1, Math.ceil(item.purchaseGrams / 50));
    return `${count} egg${count === 1 ? "" : "s"} (${grams.toLocaleString("en-US")} g)`;
  }
  const amount = `${grams.toLocaleString("en-US")} g`;
  const heavy: StoreSection[] = ["meat", "seafood", "produce", "frozen", "plant"];
  if (grams >= 200 && heavy.includes(item.section)) {
    const pounds = item.purchaseGrams / 453.59237;
    const pretty = pounds >= 10 ? pounds.toFixed(0) : pounds.toFixed(1);
    return `${amount} (about ${pretty} lb)`;
  }
  return amount;
}

export function purchasePhrase(ingredient: Ingredient, edibleGrams: number): string {
  const edible = Math.round(edibleGrams);
  if (ingredient.id === "eggs") {
    const count = Math.max(1, Math.round(edibleGrams / 50));
    return `${count} egg${count === 1 ? "" : "s"} (${edible} g)`;
  }
  if (ingredient.purchaseFactor < 0.98) {
    const dry = Math.max(1, Math.round(edibleGrams * ingredient.purchaseFactor));
    return `${edible} g cooked (about ${dry} g dry)`;
  }
  return `${edible} g`;
}

export function shoppingListText(plan: Plan): string {
  const lines = [
    "Shopping list",
    "Estimated typical US grocery prices — not live store prices.",
    "",
  ];
  for (const section of SECTION_ORDER) {
    const items = plan.shopping.filter((item) => item.section === section);
    if (!items.length) continue;
    lines.push(SECTION_LABELS[section]);
    for (const item of items) {
      lines.push(`- ${item.name}: ${formatBuyAmount(item)} — est. ${formatMoney(item.cost)}`);
    }
    lines.push("");
  }
  lines.push(`Estimated total: ${formatMoney(plan.estimatedCost)}`);
  lines.push(
    `Budget for this prep: ${formatMoney(plan.budgetForPlan)} (from ${formatMoney(plan.weeklyBudget)} per week)`,
  );
  lines.push(plan.withinBudget ? "Estimated total is within budget." : "Estimated total is over budget.");
  return lines.join("\n");
}
