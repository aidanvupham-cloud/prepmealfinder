# Aidan's Meal Prep

A personal meal-prep planner. Answer six short questions and get a weekly plan, macros, batch-cook steps, and a shopping list. Everything runs in the browser. There is no account, no API key, and no server.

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
3. Calories per meal and meals per day
4. How many days to prep
5. Carbs, vegetables, restrictions, allergies, and foods to avoid
6. Optional goal (cut, maintain, bulk), cook time, and equipment

The result is one plate per meal with ingredients in grams, calories, and protein, carbs, and fat. A shopping list groups what to buy by store section. You can swap a meal, check off items, edit the estimated prices, copy the list, or print. Answers and the plan stay in `localStorage` on this device.

The weekly budget is scaled to the number of days (`weekly budget × days / 7`). If a first draft would cost more than that, the planner swaps in cheaper proteins and staple sides you already said you eat.

## Where the numbers come from

Nutrition values are standard per-100 g figures for the edible form named on each food (raw, cooked, or drained), in the style of USDA FoodData Central. They are reference numbers, not a lab test of a package in your kitchen.

Prices are **estimated typical US grocery shelf prices**, rounded for planning. They are not live store prices and not quotes from a retailer. Edit any price on the results screen if your store differs. The label on the plan says this in the app too.

Portion math is deterministic. The same answers always produce the same plan. Each meal is solved to land within about 10% of the calorie target.
