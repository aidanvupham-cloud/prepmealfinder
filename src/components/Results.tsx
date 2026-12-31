import { useState } from "react";
import { getIngredient } from "../data/ingredients";
import { formatBuyAmount, formatMacro, formatMealAmount, formatMoney, shoppingListText } from "../lib/format";
import {
  SECTION_LABELS,
  SECTION_ORDER,
  type Answers,
  type MacroTargets,
  type Plan,
  type ShoppingItem,
} from "../types";

interface ResultsProps {
  answers: Answers;
  plan: Plan;
  averages: MacroTargets;
  dirty: boolean;
  checked: string[];
  priceOverrides: Record<string, number>;
  swapNote: string | null;
  onCheck: (id: string, on: boolean) => void;
  onSwap: (mealId: string) => void;
  onEdit: () => void;
  onRebuild: () => void;
  onPrice: (id: string, value: number | null) => void;
  onResetPrices: () => void;
  onStartOver: () => void;
}

export function Results({
  answers,
  plan,
  averages,
  dirty,
  checked,
  priceOverrides,
  swapNote,
  onCheck,
  onSwap,
  onEdit,
  onRebuild,
  onPrice,
  onResetPrices,
  onStartOver,
}: ResultsProps) {
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const days = [...new Set(plan.meals.map((meal) => meal.day))];
  const ratio = plan.budgetForPlan > 0 ? plan.estimatedCost / plan.budgetForPlan : 1;
  const shareLabel =
    answers.days === 7
      ? `This prep is a full week, so the budget is ${formatMoney(plan.weeklyBudget)}.`
      : `${answers.days} days is ${formatMoney(plan.budgetForPlan)} of your ${formatMoney(plan.weeklyBudget)} weekly budget.`;

  const copyList = async () => {
    const text = shoppingListText(plan);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      window.prompt("Copy this shopping list:", text);
    }
  };

  return (
    <div data-testid="results">
      <div className="print-only">
        <h1>Aidan's meal prep</h1>
        <p>Nutrition uses standard per-100 g values. Prices are estimated typical US grocery prices, not live store prices.</p>
      </div>
      <div className="results-intro">
        <div>
          <p className="kicker">Your prep plan</p>
          <h1>Here's the week, plated.</h1>
          <p className="lede">
            {answers.days} days · {answers.mealsPerDay} meal{answers.mealsPerDay === 1 ? "" : "s"} a day ·{" "}
            {answers.caloriesPerMeal} kcal target. About {plan.activeMinutes} minutes of cooking if you go one thing at a
            time.
          </p>
        </div>
        <div className="results-actions no-print">
          <button type="button" className="btn btn-ghost" onClick={onEdit}>
            Edit answers
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void copyList()}>
            {copied ? "Copied" : "Copy list"}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>

      {dirty && (
        <p className="banner note no-print">
          Your answers changed.{" "}
          <button type="button" className="text-btn" onClick={onRebuild}>
            Update the plan
          </button>
        </p>
      )}
      {plan.warnings.map((warning) => (
        <p key={warning} className={plan.withinBudget ? "banner note" : "banner warn"}>
          {warning}
        </p>
      ))}
      {swapNote && (
        <p className="banner note" role="status">
          {swapNote}
        </p>
      )}

      <section className="summary card" aria-label="Budget and macros">
        <div className="summary-top">
          <div>
            <p className="estimate-label">Estimated total</p>
            <p className="summary-cost">
              {formatMoney(plan.estimatedCost)}
              <span> of {formatMoney(plan.budgetForPlan)}</span>
            </p>
            <p className={plan.withinBudget ? "status good" : "status bad"}>
              {plan.withinBudget ? "Within budget" : "Over budget"}
            </p>
          </div>
          <p className="summary-copy">{shareLabel}</p>
        </div>
        <div
          className={plan.withinBudget ? "meter" : "meter over"}
          aria-hidden="true"
        >
          <div className="meter-fill" style={{ width: `${Math.min(100, Math.max(4, ratio * 100))}%` }} />
        </div>
        <p className="fine-print">
          Prices are <strong>estimated</strong> typical US grocery prices for planning. They are not live store prices.
          Nutrition uses standard per-100 g figures, scaled to the grams on each meal.
        </p>
        <dl className="macro-compare">
          <div>
            <dt>Average plate</dt>
            <dd>
              {Math.round(averages.kcal)} kcal · {formatMacro(averages.protein)} protein · {formatMacro(averages.carbs)}{" "}
              carbs · {formatMacro(averages.fat)} fat
            </dd>
          </div>
          <div>
            <dt>Target</dt>
            <dd>
              {Math.round(plan.targets.kcal)} kcal · {formatMacro(plan.targets.protein)} protein ·{" "}
              {formatMacro(plan.targets.carbs)} carbs · {formatMacro(plan.targets.fat)} fat
            </dd>
          </div>
        </dl>
      </section>

      <div className="results-layout">
        <div id="plan">
          {days.map((day) => {
            const meals = plan.meals.filter((meal) => meal.day === day);
            const dayKcal = meals.reduce((sum, meal) => sum + meal.kcal, 0);
            return (
              <section key={day} className="day-block">
                <div className="day-head">
                  <h2>Day {day}</h2>
                  <p>
                    {Math.round(dayKcal)} kcal · est. {formatMoney(meals.reduce((sum, meal) => sum + meal.cost, 0))}
                  </p>
                </div>
                <div className="meal-grid">
                  {meals.map((meal) => (
                    <article key={meal.id} className="meal card" data-testid="recipe-card">
                      <div className="meal-top">
                        <p className="meal-slot">{meal.slotLabel}</p>
                        <button type="button" className="text-btn no-print" onClick={() => onSwap(meal.id)}>
                          Swap meal
                        </button>
                      </div>
                      <p className="meal-meta">
                        {meal.flavor}
                        {meal.minutes ? ` · ${meal.minutes} min` : ""}
                        {meal.easy ? " · easy" : ""}
                      </p>
                      <h3>{meal.title}</h3>
                      <ul className="macro-pills">
                        <li>
                          <strong>{Math.round(meal.kcal)}</strong> kcal
                        </li>
                        <li>
                          <strong>{formatMacro(meal.protein)}</strong> protein
                        </li>
                        <li>
                          <strong>{formatMacro(meal.carbs)}</strong> carbs
                        </li>
                        <li>
                          <strong>{formatMacro(meal.fat)}</strong> fat
                        </li>
                      </ul>
                      <ul className="ingredient-list">
                        {meal.ingredients
                          .filter((ingredient) => ingredient.role !== "pantry")
                          .map((ingredient) => (
                            <li key={ingredient.id}>
                              <span>{ingredient.name}</span>
                              <span>{formatMealAmount(ingredient)}</span>
                            </li>
                          ))}
                      </ul>
                      <p className="pantry-line">
                        Pantry basics:{" "}
                        {meal.ingredients
                          .filter((ingredient) => ingredient.role === "pantry")
                          .map((ingredient) => ingredient.name.toLowerCase())
                          .join(", ") || "salt and pepper"}
                      </p>
                      {meal.steps?.length ? (
                        <ol className="recipe-steps">
                          {meal.steps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      ) : null}
                      {meal.cookware && (
                        <p className="meal-cookware">
                          Cookware: {meal.cookware}
                          {meal.featured ? " · featured recipe" : ""}
                        </p>
                      )}
                      {(meal.creator || meal.sourceUrl) && (
                        <p className="meal-credit">
                          Adapted from{" "}
                          {meal.sourceUrl ? (
                            <a href={meal.sourceUrl} target="_blank" rel="noopener noreferrer">
                              {meal.creator ?? "the original"}
                            </a>
                          ) : (
                            meal.creator
                          )}
                        </p>
                      )}
                      {meal.note && <p className="meal-note">{meal.note}</p>}
                      <p className="meal-cost">est. {formatMoney(meal.cost)}</p>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}

          <section className="card prep" id="prep">
            <h2>Batch prep</h2>
            <p className="lede">
              Each card has the steps for that recipe. Cook repeated foods in one batch, then portion the grams on the card.
              Seasoning stays in the pantry basics, shared across the week.
            </p>
            <ol className="steps">
              {plan.batchSteps.map((batchStep) => (
                <li key={batchStep.title}>
                  <h3>{batchStep.title}</h3>
                  <p>{batchStep.detail}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="shopping card" id="shopping" aria-label="Shopping list">
          <div className="shopping-head">
            <h2>Shopping list</h2>
            <p className="fine-print">Check items off as you shop. The list stays on this device.</p>
          </div>
          {SECTION_ORDER.map((section) => {
            const items = plan.shopping.filter((item) => item.section === section);
            if (!items.length) return null;
            const subtotal = items.reduce((sum, item) => sum + item.cost, 0);
            return (
              <section key={section} className="shop-section">
                <div className="shop-section-head">
                  <h3>{SECTION_LABELS[section]}</h3>
                  <span>est. {formatMoney(subtotal)}</span>
                </div>
                {section === "basics" && (
                  <p className="fine-print">The same short list for every recipe. Buy once, then skip what you already own.</p>
                )}
                <ul className="shop-list">
                  {items.map((item) => (
                    <ShopRow key={item.id} item={item} checked={checked.includes(item.id)} onCheck={onCheck} />
                  ))}
                </ul>
              </section>
            );
          })}
          <p className="shop-total">
            Estimated total <strong>{formatMoney(plan.estimatedCost)}</strong>
          </p>
          <div className="no-print price-editor">
            <details>
              <summary>Edit estimated prices</summary>
              <p className="fine-print">
                Dollars per 100 g of the form you buy. These stay estimates. Changing them updates the total. Rebuild the
                plan if you want cheaper foods to take over.
              </p>
              <ul className="price-list">
                {plan.shopping
                  .filter((item) => item.id !== "spice-kit")
                  .map((item) => {
                    const fallback = getIngredient(item.id)?.pricePer100g ?? item.pricePer100g;
                    const value = priceOverrides[item.id] ?? fallback;
                    return (
                      <li key={item.id}>
                        <label>
                          <span>{item.name}</span>
                          <span className="price-input">
                            <span aria-hidden="true">$</span>
                            <input
                              type="number"
                              min={0}
                              step={0.01}
                              aria-label={`Estimated price per 100 grams for ${item.name}`}
                              value={Number.isFinite(value) ? value : 0}
                              onChange={(event) => {
                                const next = Number(event.target.value);
                                if (Number.isFinite(next) && next >= 0) onPrice(item.id, next);
                              }}
                            />
                          </span>
                        </label>
                      </li>
                    );
                  })}
              </ul>
              <button type="button" className="text-btn" onClick={onResetPrices}>
                Reset prices to the built-in estimates
              </button>
            </details>
          </div>
        </aside>
      </div>

      <div className="footer-actions no-print">
        {confirmReset ? (
          <p className="banner warn">
            Clear this plan and start the questions over?
            <button type="button" className="text-btn" onClick={onStartOver}>
              Yes, start over
            </button>
            <button type="button" className="text-btn" onClick={() => setConfirmReset(false)}>
              Keep it
            </button>
          </p>
        ) : (
          <button type="button" className="text-btn" onClick={() => setConfirmReset(true)}>
            Start over
          </button>
        )}
      </div>
    </div>
  );
}

function ShopRow({
  item,
  checked,
  onCheck,
}: {
  item: ShoppingItem;
  checked: boolean;
  onCheck: (id: string, on: boolean) => void;
}) {
  return (
    <li className={checked ? "shop-item done" : "shop-item"}>
      <label>
        <input type="checkbox" checked={checked} onChange={(event) => onCheck(item.id, event.target.checked)} />
        <span>
          <span className="shop-name">{item.name}</span>
          <span className="shop-amount">{formatBuyAmount(item)}</span>
          {item.edibleNote && <span className="shop-note">{item.edibleNote}</span>}
        </span>
        <span className="shop-price">est. {formatMoney(item.cost)}</span>
      </label>
    </li>
  );
}
