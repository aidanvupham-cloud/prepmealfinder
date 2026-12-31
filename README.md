# Aidan's Meal Prep

A personal meal-prep planner. Answer seven short questions and get a weekly plan of recipes, macros, batch-cook steps, and a shopping list. Everything runs in the browser. There is no account, no API key, and no server.

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

```bash
npm test
npm run build
```

`npm test` checks the plan generator. `npm run build` typechecks and writes a static site to `dist/`.

## What it does

The questionnaire asks, in order:

1. Weekly grocery budget (tight $50, moderate $80, flexible $120, or your own amount)
2. Proteins
3. Cuisine and effort: Asian, Chinese, Japanese, Korean, Thai, Mexican, Italian, Mediterranean, American/BBQ, plus an easy/minimal-effort toggle and a spice limit (minimal by default)
4. Calories per meal and meals per day
5. How many days to prep
6. Carbs, vegetables, restrictions, allergies, and foods to avoid
7. Optional goal (cut, maintain, bulk) and cook time
8. Cookware: "What cookware do you have?" (frying pan, pot, microwave, oven + sheet pan, rice cooker, air fryer, slow cooker / Instant Pot). Defaults to a small kit of pan + pot + microwave. Only recipes whose cookware needs are met are shown; no-cook recipes are always allowed.

Each meal is an original recipe template: a name, cuisine, short steps, and ingredients in grams, with calories and protein, carbs, and fat. Swap a meal to another recipe that still fits. The shopping list groups the store sections and keeps a short pantry-basics list (salt, pepper, garlic powder, oil, and at most one shared sauce when you allow it), deduped across recipes. You can check items off, edit the estimated prices, copy the list, or print. Answers and the plan stay in `localStorage` on this device.

The weekly budget is scaled to the number of days (`weekly budget × days / 7`). If a first draft would cost more than that, the planner swaps in cheaper recipes that use foods you already said you eat.

## Where the numbers come from

Nutrition values are standard per-100 g figures for the edible form named on each food (raw, cooked, or drained), in the style of USDA FoodData Central. They are reference numbers, not a lab test of a package in your kitchen.

Prices are **estimated typical US grocery shelf prices**, rounded for planning. They are not live store prices and not quotes from a retailer. Edit any price on the results screen if your store differs. The label on the plan says this in the app too.

Portion math is deterministic. The same answers always produce the same plan. Each meal is solved to land within about 10% of the calorie target.

## Recipes

The library holds the 38 hand-written featured recipes in `src/data/curated/` plus a generated library built at runtime from proteins, carbs, vegetables, cooking methods, and cuisine flavors, filtered by pairing rules. Every recipe declares the cookware it needs. To add a hand-written recipe, see `CONTRIBUTING-recipes.md`.
