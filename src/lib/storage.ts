import { normalizeCookware } from "../data/cookware";
import { defaultAnswers, type Phase, type Plan, type SavedState, type ThemeChoice } from "../types";

const KEY = "aidan-meal-prep-v1";

function isTheme(value: unknown): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

function isPhase(value: unknown): value is Phase {
  return value === "quiz" || value === "results";
}

function sanitizeOverrides(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object") return {};
  const overrides: Record<string, number> = {};
  for (const [id, price] of Object.entries(value as Record<string, unknown>)) {
    if (typeof price === "number" && Number.isFinite(price) && price >= 0 && price < 100) {
      overrides[id] = price;
    }
  }
  return overrides;
}

function looksLikePlan(value: unknown): value is Plan {
  if (!value || typeof value !== "object") return false;
  const plan = value as Plan;
  return Array.isArray(plan.meals) && Array.isArray(plan.shopping);
}

export function loadState(): SavedState | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    if (!parsed || typeof parsed !== "object" || !parsed.answers) return null;
    const step = typeof parsed.step === "number" && parsed.step >= 0 && parsed.step <= 7 ? parsed.step : 0;
    return {
      answers: {
        ...defaultAnswers(),
        ...parsed.answers,
        equipment: normalizeCookware(parsed.answers.equipment ?? defaultAnswers().equipment),
      },
      step,
      phase: isPhase(parsed.phase) ? parsed.phase : "quiz",
      plan: looksLikePlan(parsed.plan) ? parsed.plan : null,
      priceOverrides: sanitizeOverrides(parsed.priceOverrides),
      checked: Array.isArray(parsed.checked) ? parsed.checked.filter((id) => typeof id === "string") : [],
      theme: isTheme(parsed.theme) ? parsed.theme : "system",
      answersKey: typeof parsed.answersKey === "string" ? parsed.answersKey : "",
    };
  } catch {
    return null;
  }
}

export function saveState(state: SavedState): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* Private mode or a full disk should not break the planner. */
  }
}

export function clearState(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
