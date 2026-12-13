import { useEffect, useMemo, useState } from "react";
import { Quiz } from "./components/Quiz";
import { Results } from "./components/Results";
import { answersKey, generatePlan, repricePlan, swapMeal } from "./lib/generate";
import { loadState, saveState } from "./lib/storage";
import { defaultAnswers, type Answers, type Phase, type Plan, type ThemeChoice } from "./types";

const saved = loadState();

function prefersDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function App() {
  const [answers, setAnswers] = useState<Answers>(saved?.answers ?? defaultAnswers());
  const [step, setStep] = useState(saved?.step ?? 0);
  const [phase, setPhase] = useState<Phase>(saved?.plan ? (saved.phase ?? "quiz") : "quiz");
  const [plan, setPlan] = useState<Plan | null>(saved?.plan ?? null);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>(saved?.priceOverrides ?? {});
  const [checked, setChecked] = useState<string[]>(saved?.checked ?? []);
  const [theme, setTheme] = useState<ThemeChoice>(saved?.theme ?? "system");
  const [savedKey, setSavedKey] = useState(saved?.answersKey ?? "");
  const [error, setError] = useState<string | null>(null);
  const [swapNote, setSwapNote] = useState<string | null>(null);

  const dirty = plan ? savedKey !== answersKey(answers) : false;
  const dark = theme === "dark" || (theme === "system" && prefersDark());

  useEffect(() => {
    if (theme === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    saveState({
      answers,
      step,
      phase,
      plan,
      priceOverrides,
      checked,
      theme,
      answersKey: savedKey,
    });
  }, [answers, step, phase, plan, priceOverrides, checked, theme, savedKey]);

  const build = () => {
    const result = generatePlan(answers, priceOverrides);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    setPlan(result.plan);
    setSavedKey(answersKey(answers));
    setPhase("results");
    setError(null);
    setSwapNote(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const summary = useMemo(() => {
    if (!plan) return null;
    const count = plan.meals.length || 1;
    const totals = plan.meals.reduce(
      (sum, meal) => ({
        kcal: sum.kcal + meal.kcal,
        protein: sum.protein + meal.protein,
        carbs: sum.carbs + meal.carbs,
        fat: sum.fat + meal.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
    return {
      kcal: totals.kcal / count,
      protein: totals.protein / count,
      carbs: totals.carbs / count,
      fat: totals.fat / count,
    };
  }, [plan]);

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="app">
        <header className="topbar no-print">
          <div className="brand">
            <Logo />
            <div>
              <p className="brand-name">Aidan's Prep</p>
              <p className="brand-tag">A week of meals, built around what you like.</p>
            </div>
          </div>
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme(dark ? "light" : "dark")}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {dark ? "Light mode" : "Dark mode"}
          </button>
        </header>
        <main id="main">
          {phase === "results" && plan && summary ? (
            <Results
              answers={answers}
              plan={plan}
              averages={summary}
              dirty={dirty}
              checked={checked}
              priceOverrides={priceOverrides}
              swapNote={swapNote}
              onCheck={(id, on) => setChecked((current) => (on ? [...current, id] : current.filter((item) => item !== id)))}
              onSwap={(mealId) => {
                if (!plan) return;
                const result = swapMeal(plan, mealId, answers, priceOverrides);
                if (!result.ok) {
                  setSwapNote(result.reason);
                  return;
                }
                setPlan(result.plan);
                setSwapNote(result.changed ? null : "That's the only combination with the foods you picked.");
              }}
              onEdit={() => {
                setPhase("quiz");
                setStep(0);
                setError(null);
              }}
              onRebuild={build}
              onPrice={(id, value) => {
                const next = { ...priceOverrides };
                if (value === null) delete next[id];
                else next[id] = value;
                setPriceOverrides(next);
                setPlan(repricePlan(plan, next));
              }}
              onResetPrices={() => {
                setPriceOverrides({});
                setPlan(repricePlan(plan, {}));
              }}
              onStartOver={() => {
                const fresh = defaultAnswers();
                setAnswers(fresh);
                setStep(0);
                setPhase("quiz");
                setPlan(null);
                setChecked([]);
                setPriceOverrides({});
                setSavedKey("");
                setError(null);
                setSwapNote(null);
              }}
            />
          ) : (
            <Quiz
              answers={answers}
              step={step}
              error={error}
              hasPlan={Boolean(plan)}
              onChange={(next) => {
                setAnswers(next);
                setError(null);
              }}
              onStep={setStep}
              onFinish={build}
              onBackToPlan={() => {
                if (plan) setPhase("results");
              }}
            />
          )}
        </main>
      </div>
    </>
  );
}

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="12" fill="#1f7a4d" />
      <path
        d="M8 22.5c1.6-2.4 4-6.2 10-6.2s8.4 3.8 10 6.2"
        fill="none"
        stroke="#f6f3ec"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M18 9.2c.8 2.2-.2 3.6-2 4"
        fill="none"
        stroke="#f6f3ec"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}
