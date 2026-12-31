import { useEffect, useRef, useState, type RefObject } from "react";
import { ingredientsByKind } from "../data/ingredients";
import { macroTargets, resolvePantry } from "../lib/generate";
import { formatMoney } from "../lib/format";
import {
  BUDGET_MAX,
  BUDGET_MIN,
  CALORIE_MAX,
  CALORIE_MIN,
  DAY_MAX,
  DAY_MIN,
  MEAL_MAX,
  MEAL_MIN,
  PRESET_BUDGETS,
  STEP_COUNT,
  type Allergy,
  type Answers,
  type BudgetPreset,
  type CookTime,
  type CuisineId,
  type Goal,
  type Restriction,
  type SpiceLevel,
} from "../types";
import { CUISINE_OPTIONS } from "../data/recipes";
import { COOKWARE_OPTIONS } from "../data/cookware";
import { cookwareSummary } from "../lib/generate";

const STEP_META = [
  { title: "Budget", hint: "What a week should cost" },
  { title: "Proteins", hint: "The foods you want" },
  { title: "Cuisine", hint: "The styles you want" },
  { title: "Calories", hint: "How full each meal is" },
  { title: "Days", hint: "How long this prep lasts" },
  { title: "Plate", hint: "Carbs, veg, and skip list" },
  { title: "Kitchen", hint: "Goal and cooking time" },
  { title: "Cookware", hint: "What you can cook with" },
];

const PROTEINS = ingredientsByKind("protein");
const CARBS = ingredientsByKind("carb");
const VEGETABLES = ingredientsByKind("vegetable");

const RESTRICTIONS: { id: Restriction; label: string }[] = [
  { id: "vegetarian", label: "Vegetarian" },
  { id: "vegan", label: "Vegan" },
  { id: "gluten-free", label: "Gluten-free" },
  { id: "dairy-free", label: "Dairy-free" },
];

const ALLERGIES: { id: Allergy; label: string }[] = [
  { id: "fish", label: "Fish" },
  { id: "shellfish", label: "Shellfish" },
  { id: "egg", label: "Egg" },
  { id: "soy", label: "Soy" },
  { id: "dairy", label: "Dairy" },
  { id: "gluten", label: "Gluten" },
  { id: "nuts", label: "Tree nuts" },
  { id: "peanut", label: "Peanut" },
  { id: "sesame", label: "Sesame" },
];

const EQUIPMENT = COOKWARE_OPTIONS;

interface QuizProps {
  answers: Answers;
  step: number;
  error: string | null;
  hasPlan: boolean;
  onChange: (answers: Answers) => void;
  onStep: (step: number) => void;
  onFinish: () => void;
  onBackToPlan: () => void;
}

export function Quiz({ answers, step, error, hasPlan, onChange, onStep, onFinish, onBackToPlan }: QuizProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [tried, setTried] = useState(false);
  const check = validateStep(step, answers);
  const showError = tried && !check.ok;

  useEffect(() => {
    setTried(false);
    headingRef.current?.focus();
  }, [step]);

  const patch = (partial: Partial<Answers>) => onChange({ ...answers, ...partial });

  const goNext = () => {
    const current = validateStep(step, answers);
    if (!current.ok) {
      setTried(true);
      return;
    }
    if (step === STEP_COUNT - 1) onFinish();
    else onStep(step + 1);
  };

  const openStep = (target: number) => {
    if (target === step) return;
    if (target < step) {
      onStep(target);
      return;
    }
    for (let index = step; index < target; index += 1) {
      if (!validateStep(index, answers).ok) {
        setTried(true);
        return;
      }
    }
    onStep(target);
  };

  return (
    <div className="quiz-shell">
      <nav className="step-rail" aria-label="Questions">
        {STEP_META.map((item, index) => (
          <button
            key={item.title}
            type="button"
            className={index === step ? "rail-step current" : "rail-step"}
            aria-current={index === step ? "step" : undefined}
            onClick={() => openStep(index)}
          >
            <span className="rail-index">{index + 1}</span>
            <span>
              <span className="rail-title">{item.title}</span>
              <span className="rail-hint">{item.hint}</span>
            </span>
          </button>
        ))}
      </nav>
      <section className="card quiz-card" data-testid={step === 0 ? "budget-step" : step === 2 ? "cuisine-step" : `step-${step}`}>
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STEP_COUNT}
          aria-valuenow={step + 1}
          aria-label="Questionnaire progress"
        >
          <div className="progress-fill" style={{ width: `${((step + 1) / STEP_COUNT) * 100}%` }} />
        </div>
        <p className="kicker">
          Question {step + 1} of {STEP_COUNT}
          <span aria-hidden="true"> · {STEP_META[step].title}</span>
        </p>
        <div className="step-panel" key={step}>
          {step === 0 && <BudgetStep answers={answers} onChange={patch} headingRef={headingRef} />}
          {step === 1 && <ProteinStep answers={answers} onChange={patch} headingRef={headingRef} />}
          {step === 2 && <CuisineStep answers={answers} onChange={patch} headingRef={headingRef} />}
          {step === 3 && <CalorieStep answers={answers} onChange={patch} headingRef={headingRef} />}
          {step === 4 && <DaysStep answers={answers} onChange={patch} headingRef={headingRef} />}
          {step === 5 && <FoodsStep answers={answers} onChange={patch} headingRef={headingRef} />}
          {step === 6 && <KitchenStep answers={answers} onChange={patch} headingRef={headingRef} />}
          {step === 7 && <CookwareStep answers={answers} onChange={patch} headingRef={headingRef} />}
        </div>
        {(showError || error) && (
          <p className="banner warn" role="alert">
            {error || check.message}
          </p>
        )}
        {!showError && !error && check.note && <p className="banner note">{check.note}</p>}
        <div className="quiz-actions">
          <button type="button" className="btn btn-ghost" onClick={() => onStep(step - 1)} disabled={step === 0}>
            Back
          </button>
          <div className="action-cluster">
            {hasPlan && (
              <button type="button" className="btn btn-ghost" onClick={onBackToPlan}>
                Current plan
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={goNext}>
              {step === STEP_COUNT - 1 ? "Build my plan" : "Next"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function validateStep(step: number, answers: Answers): { ok: boolean; message?: string; note?: string } {
  if (step === 0) {
    if (!Number.isFinite(answers.weeklyBudget) || answers.weeklyBudget < BUDGET_MIN || answers.weeklyBudget > BUDGET_MAX) {
      return { ok: false, message: "Enter a weekly budget between $1 and $2,000." };
    }
    return { ok: true };
  }
  if (step === 1) {
    if (!answers.proteins.length) return { ok: false, message: "Pick at least one protein you actually want to eat." };
    return { ok: true };
  }
  if (step === 2) {
    if (!answers.cuisines.length) return { ok: false, message: "Pick at least one cuisine so the recipes have a direction." };
    return { ok: true };
  }
  if (step === 3) {
    if (answers.caloriesPerMeal < CALORIE_MIN || answers.caloriesPerMeal > CALORIE_MAX) {
      return { ok: false, message: "Set each meal between 300 and 1,200 calories." };
    }
    if (answers.mealsPerDay < MEAL_MIN || answers.mealsPerDay > MEAL_MAX) {
      return { ok: false, message: "Choose 1 to 6 meals a day." };
    }
    return { ok: true };
  }
  if (step === 4) {
    if (answers.days < DAY_MIN || answers.days > DAY_MAX) return { ok: false, message: "Prep for 1 to 14 days." };
    return { ok: true };
  }
  if (step === 5) {
    const resolved = resolvePantry(answers);
    if (!resolved.ok) return { ok: false, message: resolved.reason };
    if (resolved.pantry.dropped.length) {
      return {
        ok: true,
        note: `${resolved.pantry.dropped.join(", ")} won't show up, because of your restrictions or avoid list.`,
      };
    }
    return { ok: true };
  }
  return { ok: true };
}

function BudgetStep({
  answers,
  onChange,
  headingRef,
}: {
  answers: Answers;
  onChange: (partial: Partial<Answers>) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const choose = (preset: Exclude<BudgetPreset, "custom">) => {
    onChange({ budgetPreset: preset, weeklyBudget: PRESET_BUDGETS[preset] });
  };

  const editAmount = (raw: string) => {
    if (raw === "") {
      onChange({ weeklyBudget: 0, budgetPreset: "custom" });
      return;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const budgetPreset: BudgetPreset = value === 50 ? "tight" : value === 80 ? "moderate" : value === 120 ? "flexible" : "custom";
    onChange({ weeklyBudget: value, budgetPreset });
  };

  return (
    <>
      <p className="hello">Hey Aidan</p>
      <h1 ref={headingRef} tabIndex={-1}>
        What's a comfortable grocery budget for the week?
      </h1>
      <p className="lede" id="budget-help">
        We'll aim to keep this prep inside that number. Every price you see later is an estimated typical US grocery
        price, not a live store price.
      </p>
      <p className="preset-caption">
        {answers.budgetPreset === "tight"
          ? "Tight leans on staples and cheaper proteins."
          : answers.budgetPreset === "flexible"
            ? "Flexible leaves room for salmon and pricier produce."
            : answers.budgetPreset === "custom"
              ? "We'll use the amount you type below."
              : "Moderate leaves room to rotate a few favorites."}
      </p>
      <div className="presets" role="group" aria-labelledby="budget-help">
        <Preset
          pressed={answers.budgetPreset === "tight"}
          title="Tight"
          value="$50"
          detail="Staples and cheaper proteins"
          onClick={() => choose("tight")}
        />
        <Preset
          pressed={answers.budgetPreset === "moderate"}
          title="Moderate"
          value="$80"
          detail="Room to rotate a few favorites"
          onClick={() => choose("moderate")}
        />
        <Preset
          pressed={answers.budgetPreset === "flexible"}
          title="Flexible"
          value="$120"
          detail="Salmon can show up more often"
          onClick={() => choose("flexible")}
        />
      </div>
      <label className="field">
        <span>Weekly amount</span>
        <span className="money-input">
          <span aria-hidden="true">$</span>
          <input
            type="number"
            inputMode="decimal"
            min={BUDGET_MIN}
            max={BUDGET_MAX}
            step={1}
            value={answers.weeklyBudget || ""}
            aria-describedby="budget-help"
            onChange={(event) => editAmount(event.target.value)}
          />
          <span className="suffix">per week</span>
        </span>
      </label>
    </>
  );
}

function Preset({
  pressed,
  title,
  value,
  detail,
  onClick,
}: {
  pressed: boolean;
  title: string;
  value: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={pressed ? "preset on" : "preset"} aria-pressed={pressed} onClick={onClick}>
      <span className="preset-kicker">{title}</span>
      <span className="preset-value">{value}</span>
      <span className="preset-detail">{detail}</span>
    </button>
  );
}

function ProteinStep({
  answers,
  onChange,
  headingRef,
}: {
  answers: Answers;
  onChange: (partial: Partial<Answers>) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        Which proteins do you actually want to eat?
      </h1>
      <p className="lede">Pick as many as you like. We'll rotate them, and cheaper ones step in if the budget gets tight.</p>
      <div className="inline-actions">
        <button
          type="button"
          className="text-btn"
          onClick={() => onChange({ proteins: ["chicken-breast", "chicken-thigh", "eggs", "tofu"] })}
        >
          Starter set
        </button>
        <button type="button" className="text-btn" onClick={() => onChange({ proteins: [] })} disabled={!answers.proteins.length}>
          Clear
        </button>
        <span className="count">{answers.proteins.length} selected</span>
      </div>
      <ChipGroup
        label="Proteins"
        options={PROTEINS.map((item) => ({ id: item.id, label: item.name }))}
        selected={answers.proteins}
        onToggle={(id) => onChange({ proteins: toggle(answers.proteins, id) })}
      />
    </>
  );
}

function CuisineStep({
  answers,
  onChange,
  headingRef,
}: {
  answers: Answers;
  onChange: (partial: Partial<Answers>) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const spiceOptions: { id: SpiceLevel; title: string; detail: string }[] = [
    { id: "minimal", title: "Minimal", detail: "Salt, pepper, garlic powder, and oil" },
    { id: "everyday", title: "A few bottles", detail: "Also soy, chili flakes, or Italian seasoning when a recipe uses one" },
  ];
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        What kind of cooking do you want this week?
      </h1>
      <p className="lede">
        Pick every style that sounds good. Recipes stay simple: a short shared pantry, not a different spice jar for every meal.
      </p>
      <ChipGroup
        label="Cuisines"
        options={CUISINE_OPTIONS}
        selected={answers.cuisines}
        onToggle={(id) => onChange({ cuisines: toggle(answers.cuisines, id as CuisineId) })}
      />
      <h2 className="subhead">How much effort?</h2>
      <button
        type="button"
        className={answers.easy ? "choice on easy-toggle" : "choice easy-toggle"}
        aria-pressed={answers.easy}
        onClick={() => onChange({ easy: !answers.easy })}
      >
        <span className="choice-title">Easy / minimal effort</span>
        <span className="choice-detail">Few steps. One pan, a sheet pan, or a rice cooker.</span>
      </button>
      <h2 className="subhead">Max spices</h2>
      <div className="choice-row spices">
        {spiceOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            className={answers.spiceLevel === option.id ? "choice on" : "choice"}
            aria-pressed={answers.spiceLevel === option.id}
            onClick={() => onChange({ spiceLevel: option.id })}
          >
            <span className="choice-title">{option.title}</span>
            <span className="choice-detail">{option.detail}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function CalorieStep({
  answers,
  onChange,
  headingRef,
}: {
  answers: Answers;
  onChange: (partial: Partial<Answers>) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const targets = macroTargets(
    clampNumber(answers.caloriesPerMeal, CALORIE_MIN, CALORIE_MAX),
    answers.goal,
  );
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        About how many calories should each meal be?
      </h1>
      <p className="lede">
        Same target for every meal, so prep stays simple. With your {answers.goal} goal, {Math.round(targets.kcal)} kcal
        is about {Math.round(targets.protein)}g protein, {Math.round(targets.carbs)}g carbs, and {Math.round(targets.fat)}g
        fat. You can change the goal on the last step.
      </p>
      <div className="segment" role="group" aria-label="Calorie presets">
        {[400, 500, 650, 800].map((calories) => (
          <button
            key={calories}
            type="button"
            className={answers.caloriesPerMeal === calories ? "segment-btn on" : "segment-btn"}
            aria-pressed={answers.caloriesPerMeal === calories}
            onClick={() => onChange({ caloriesPerMeal: calories })}
          >
            {calories}
          </button>
        ))}
      </div>
      <label className="field">
        <span>Calories per meal</span>
        <input
          type="number"
          inputMode="numeric"
          min={CALORIE_MIN}
          max={CALORIE_MAX}
          step={10}
          value={answers.caloriesPerMeal || ""}
          onChange={(event) => onChange({ caloriesPerMeal: event.target.value === "" ? 0 : Number(event.target.value) })}
        />
      </label>
      <h2 className="subhead">And how many meals are you prepping each day?</h2>
      <div className="segment" role="group" aria-label="Meals per day">
        {[2, 3, 4, 5].map((meals) => (
          <button
            key={meals}
            type="button"
            className={answers.mealsPerDay === meals ? "segment-btn on" : "segment-btn"}
            aria-pressed={answers.mealsPerDay === meals}
            onClick={() => onChange({ mealsPerDay: meals })}
          >
            {meals}
          </button>
        ))}
      </div>
      <label className="field">
        <span>Meals per day</span>
        <input
          type="number"
          inputMode="numeric"
          min={MEAL_MIN}
          max={MEAL_MAX}
          step={1}
          value={answers.mealsPerDay || ""}
          onChange={(event) => onChange({ mealsPerDay: event.target.value === "" ? 0 : Number(event.target.value) })}
        />
      </label>
    </>
  );
}

function DaysStep({
  answers,
  onChange,
  headingRef,
}: {
  answers: Answers;
  onChange: (partial: Partial<Answers>) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const share = (answers.weeklyBudget * clampNumber(answers.days, 1, 14)) / 7;
  const meals = clampNumber(answers.days, 1, 14) * clampNumber(answers.mealsPerDay, 1, 6);
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        How many days are you cooking for?
      </h1>
      <p className="lede">
        Four or five days keeps food fresh. Anything past that is an easy freeze. {answers.days || 0} days at{" "}
        {formatMoney(answers.weeklyBudget)} a week is about {formatMoney(share)} for this prep, across {meals} meals.
      </p>
      <div className="segment" role="group" aria-label="Day presets">
        {[3, 4, 5, 6, 7].map((days) => (
          <button
            key={days}
            type="button"
            className={answers.days === days ? "segment-btn on" : "segment-btn"}
            aria-pressed={answers.days === days}
            onClick={() => onChange({ days })}
          >
            {days}
          </button>
        ))}
      </div>
      <label className="field">
        <span>Days</span>
        <input
          type="number"
          inputMode="numeric"
          min={DAY_MIN}
          max={DAY_MAX}
          step={1}
          value={answers.days || ""}
          onChange={(event) => onChange({ days: event.target.value === "" ? 0 : Number(event.target.value) })}
        />
      </label>
    </>
  );
}

function FoodsStep({
  answers,
  onChange,
  headingRef,
}: {
  answers: Answers;
  onChange: (partial: Partial<Answers>) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        What carbs and vegetables should we build around?
      </h1>
      <p className="lede">Then tell us what to leave out. Allergies and "I just won't eat that" both count.</p>
      <div className="inline-actions">
        <button
          type="button"
          className="text-btn"
          onClick={() =>
            onChange({
              carbs: ["jasmine-rice", "potato", "oats"],
              vegetables: ["broccoli", "spinach", "carrot", "cabbage"],
            })
          }
        >
          Starter sides
        </button>
      </div>
      <h2 className="subhead">Carbs</h2>
      <ChipGroup
        label="Carbs"
        options={CARBS.map((item) => ({ id: item.id, label: item.name }))}
        selected={answers.carbs}
        onToggle={(id) => onChange({ carbs: toggle(answers.carbs, id) })}
      />
      <h2 className="subhead">Vegetables</h2>
      <ChipGroup
        label="Vegetables"
        options={VEGETABLES.map((item) => ({ id: item.id, label: item.name }))}
        selected={answers.vegetables}
        onToggle={(id) => onChange({ vegetables: toggle(answers.vegetables, id) })}
      />
      <h2 className="subhead">Anything you need the plan to respect?</h2>
      <ChipGroup
        label="Dietary patterns"
        options={RESTRICTIONS}
        selected={answers.restrictions}
        onToggle={(id) => onChange({ restrictions: toggle(answers.restrictions, id as Restriction) })}
      />
      <h2 className="subhead">Allergies</h2>
      <ChipGroup
        label="Allergies"
        options={ALLERGIES}
        selected={answers.allergies}
        onToggle={(id) => onChange({ allergies: toggle(answers.allergies, id as Allergy) })}
      />
      <label className="field">
        <span>Foods to avoid</span>
        <textarea
          rows={3}
          placeholder="mushrooms, cilantro, mayo"
          value={answers.avoidText}
          onChange={(event) => onChange({ avoidText: event.target.value })}
        />
      </label>
    </>
  );
}

function KitchenStep({
  answers,
  onChange,
  headingRef,
}: {
  answers: Answers;
  onChange: (partial: Partial<Answers>) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const goals: { id: Goal; title: string; detail: string }[] = [
    { id: "cut", title: "Cut", detail: "More protein, a little less starch" },
    { id: "maintain", title: "Maintain", detail: "A balanced plate" },
    { id: "bulk", title: "Bulk", detail: "More starch, protein still covered" },
  ];
  const times: { id: CookTime; title: string; detail: string }[] = [
    { id: "quick", title: "Quick", detail: "Skillet, microwave, or no-cook" },
    { id: "standard", title: "Standard", detail: "A normal prep block" },
    { id: "relaxed", title: "Relaxed", detail: "Roasting and longer cooks are fine" },
  ];
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        Want to nudge the plate, or tell us about your kitchen?
      </h1>
      <p className="lede">Totally optional. Leave the defaults if you just want dinner solved.</p>
      <h2 className="subhead">Goal</h2>
      <div className="choice-row">
        {goals.map((goal) => (
          <button
            key={goal.id}
            type="button"
            className={answers.goal === goal.id ? "choice on" : "choice"}
            aria-pressed={answers.goal === goal.id}
            onClick={() => onChange({ goal: goal.id })}
          >
            <span className="choice-title">{goal.title}</span>
            <span className="choice-detail">{goal.detail}</span>
          </button>
        ))}
      </div>
      <h2 className="subhead">How long do you want to cook?</h2>
      <div className="choice-row">
        {times.map((time) => (
          <button
            key={time.id}
            type="button"
            className={answers.cookTime === time.id ? "choice on" : "choice"}
            aria-pressed={answers.cookTime === time.id}
            onClick={() => onChange({ cookTime: time.id })}
          >
            <span className="choice-title">{time.title}</span>
            <span className="choice-detail">{time.detail}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function CookwareStep({
  answers,
  onChange,
  headingRef,
}: {
  answers: Answers;
  onChange: (partial: Partial<Answers>) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const summary = cookwareSummary(answers);
  return (
    <>
      <h1 ref={headingRef} tabIndex={-1}>
        What cookware do you have?
      </h1>
      <p className="lede">
        Pick everything you can cook with. We only show recipes you can actually make, and no-cook meals are always
        included. A small kitchen is fine: a pan, a pot, and a microwave already unlock thousands of meals.
      </p>
      <div className="choice-row cookware-grid" role="group" aria-label="Cookware">
        {EQUIPMENT.map((item) => {
          const on = answers.equipment.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={on ? "choice on" : "choice"}
              aria-pressed={on}
              data-testid={`cookware-${item.id}`}
              onClick={() => onChange({ equipment: toggle(answers.equipment, item.id) })}
            >
              <span className="choice-title">{item.label}</span>
              <span className="choice-detail">{item.detail}</span>
            </button>
          );
        })}
      </div>
      <p className="fine-print" data-testid="cookware-summary" role="status">
        {answers.equipment.length === 0 ? "Nothing selected, so you'll only get no-cook meals. " : ""}
        {summary.message}
      </p>
    </>
  );
}

function ChipGroup({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((option) => {
        const on = selected.includes(option.id);
        return (
          <button key={option.id} type="button" className={on ? "chip on" : "chip"} aria-pressed={on} onClick={() => onToggle(option.id)}>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function toggle<T extends string>(list: T[], id: T): T[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
