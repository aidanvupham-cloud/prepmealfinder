# Adding hand-written recipes

The library has two parts:

- **Hand-written (featured) recipes** in `src/data/curated/`. These are shown first and preferred when a plan is built.
- **Generated recipes**, built at runtime by `src/data/generator.ts` from proteins, carbs, vegetables, cooking methods, and cuisine flavors, filtered by the pairing rules in `src/data/pairing.ts`. Don't edit generated recipes by hand; change the rules instead.

## Where to add a recipe

Add it to `src/data/curated/recipes.ts`, inside the `CURATED_RECIPES` list. If that file gets crowded, create a new file in `src/data/curated/` (for example `videos.ts`) that exports a `CuratedRecipe[]`, then import it in `src/data/curated/index.ts` and spread it into `ALL_CURATED`.

The schema is documented field by field in `src/data/curated/schema.ts`.

## Template

```ts
dish({
  id: "lemon-chicken-couscous",        // unique, lowercase-with-dashes, never starts with "gen-"
  name: "Lemon chicken couscous bowl", // original name, your own words
  cuisines: ["mediterranean"],         // asian | chinese | japanese | korean | thai | mexican | italian | mediterranean | american
  proteinId: "chicken-breast",         // kind "protein" in src/data/ingredients.ts
  carbId: "couscous",                  // kind "carb"
  vegetableId: "zucchini",             // kind "vegetable"
  flexCarb: true,                      // any chosen carb may stand in
  flexVeg: true,                       // any chosen vegetable may stand in
  minutes: 25,
  easy: true,
  accent: null,                        // null | "soy" | "chili" | "italian" (only used when spices are "everyday")
  method: "skillet",                   // see methods below
  lead: "Slice the chicken thin so it cooks in a few minutes.", // one original sentence, shown first
  // optional:
  cookware: [["skillet"], ["pot", "microwave"]],
  steps: ["Cook the {protein} ...", "..."],
  sourceUrl: "https://example.com/video",
  creator: "Channel name",
}),
```

## Methods

| method | meaning |
|---|---|
| `skillet` | frying pan on the stovetop |
| `sheet` | oven + sheet pan |
| `rice` | rice or grain base, protein in a pan |
| `eggs` | egg plate |
| `cold` | ready-to-eat protein, sides may be cooked |
| `microwave` | microwave |
| `airfryer` | air fryer |
| `ricecooker` | rice cooker |
| `onepot` | one pot or saucepan |
| `slowcooker` | slow cooker or Instant Pot |
| `nocook` | nothing is heated |

There is no grill method. Don't add grill-only recipes.

## Cookware tags

`cookware` is a list of requirement groups. Each group lists alternatives, and the cook needs **at least one item from every group**.

- `[["skillet"], ["pot", "rice-cooker"]]` means a frying pan **and** (a pot **or** a rice cooker).
- `[["microwave"]]` means a microwave.
- `[]` means no cooking at all. These recipes are always allowed.

Valid ids: `skillet`, `pot`, `oven`, `microwave`, `rice-cooker`, `air-fryer`, `slow-cooker`.

If you leave `cookware` out, it is worked out from the method, protein, and carb by `inferCookware` in `src/data/generator.ts`. Set it yourself when the recipe needs something different.

## Steps

If you leave `steps` out, the method's default short step list is used. If you write your own, use your own words and these placeholders: `{protein}`, `{carb}`, `{veg}`, `{season}`. Keep it to 3–5 short steps.

## Recipes adapted from videos

If a recipe is adapted from a video or page, add `sourceUrl` (the link) and `creator` (the channel or author). The card shows "Adapted from <creator>" with the link. Still write the name, lead, and steps in your own words; never paste the creator's text.

## Check your work

```bash
npm test
npm run build
```

`src/test/library.test.ts` checks ids, ingredient ids, methods, cuisines, and cookware ids for every curated recipe.
