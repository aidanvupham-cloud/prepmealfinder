import type { CookNotes } from "../types";

/** Batch-cook instructions. `{amount}` is replaced with the total weight. */
export const PROTEIN_COOK: Record<string, CookNotes> = {
  "chicken-breast": {
    minutes: 25,
    oven:
      "Heat the oven to 425°F. Pat {amount} of chicken breast dry, season it, and bake on a lined sheet until 165°F, about 18–22 minutes. Rest 5 minutes, then slice.",
    stovetop:
      "Season {amount} of chicken breast. Sear it in a lidded skillet over medium heat, about 6–7 minutes per side, until 165°F. Rest, then slice.",
    airFryer:
      "Air-fry seasoned {amount} of chicken breast at 380°F for 14–16 minutes, until 165°F. Rest, then slice.",
  },
  "chicken-thigh": {
    minutes: 28,
    oven:
      "Heat the oven to 425°F. Season {amount} of chicken thigh and roast until 175°F, about 22–28 minutes. Rest, then slice.",
    stovetop:
      "Season {amount} of chicken thigh. Brown both sides in a skillet, cover, and cook on medium-low until 175°F, about 12–16 minutes. Rest, then slice.",
    airFryer:
      "Air-fry seasoned {amount} of chicken thigh at 380°F for 16–18 minutes, until 175°F.",
  },
  "ground-turkey": {
    minutes: 15,
    stovetop:
      "Brown {amount} of ground turkey in a wide skillet over medium-high heat, breaking it up, until no longer pink, about 8–10 minutes. Season in the last minute.",
    microwave:
      "Crumble {amount} of ground turkey into a microwave-safe dish. Cover and cook in 2-minute bursts, stirring, until cooked through.",
  },
  "lean-beef": {
    minutes: 15,
    stovetop:
      "Brown {amount} of lean beef in a wide skillet over medium-high heat until just cooked through, about 8 minutes. Drain if you want it leaner, then season.",
  },
  salmon: {
    minutes: 18,
    oven:
      "Heat the oven to 400°F. Season {amount} of salmon and bake until it flakes and the thickest part is about 125–130°F, usually 12–16 minutes.",
    stovetop:
      "Pat {amount} of salmon dry, season it, and sear skin-side down in a hot skillet for most of the cook, about 4–6 minutes, then flip briefly.",
    airFryer: "Air-fry seasoned {amount} of salmon at 390°F for 8–10 minutes, until it flakes.",
  },
  shrimp: {
    minutes: 8,
    stovetop:
      "Pat {amount} of shrimp dry, season, and cook in a hot skillet 1–2 minutes per side, just until pink and opaque.",
    airFryer: "Air-fry seasoned {amount} of shrimp at 400°F for 4–6 minutes, shaking once.",
  },
  eggs: {
    minutes: 12,
    stovetop:
      "Boil {amount} of eggs (that's the weight in the plan) for 10 minutes, then move them to ice water. Peel when cool. Scramble instead if you'd rather.",
    ready: "Boil or scramble {amount} of eggs. A large egg is about 50 g.",
  },
  tofu: {
    minutes: 20,
    oven:
      "Press {amount} of extra-firm tofu, cut it into slabs, season, and bake at 425°F until golden, about 20–25 minutes, flipping once.",
    stovetop:
      "Press {amount} of tofu, cube it, and pan-fry in a nonstick skillet until the sides are golden, about 10–12 minutes. Season at the end.",
    airFryer: "Air-fry pressed, cubed {amount} of tofu at 400°F for 12–15 minutes, shaking once.",
  },
  tuna: {
    minutes: 2,
    ready: "Drain {amount} of tuna. No cooking. Break it up and season when you portion.",
  },
  "ground-pork": {
    minutes: 10,
    stovetop: "Brown {amount} of ground pork in a pot or pan over medium heat, breaking it up, until it reaches 160°F.",
  },
  "pork-tenderloin": {
    minutes: 30,
    oven:
      "Heat the oven to 425°F. Season {amount} of pork tenderloin, sear it if you like, then roast until 145°F, about 18–25 minutes. Rest 5 minutes, then slice.",
    stovetop:
      "Season {amount} of pork tenderloin. Sear all sides, then cover and cook on medium-low until 145°F. Rest, then slice.",
    instantPot:
      "Season {amount} of pork tenderloin. Pressure-cook with a splash of water for about 5 minutes, natural release, until 145°F. Slice.",
  },
  tempeh: {
    minutes: 15,
    stovetop:
      "Slice {amount} of tempeh and pan-fry until the edges crisp, about 3–4 minutes per side. Season after it browns.",
    oven: "Slice {amount} of tempeh and bake at 400°F until the edges crisp, about 15 minutes.",
    airFryer: "Air-fry sliced {amount} of tempeh at 390°F for 8–10 minutes.",
  },
  edamame: {
    minutes: 6,
    microwave:
      "Microwave {amount} of shelled edamame with a spoon of water, covered, for 3–4 minutes. Season after.",
    stovetop: "Simmer {amount} of shelled edamame for 3–5 minutes. Drain and season.",
  },
  lentils: {
    minutes: 25,
    stovetop:
      "Rinse the dry lentils from the shopping list (the plan lists cooked weight). Simmer in unsalted water until just tender, usually 18–25 minutes. Drain and season.",
    instantPot: "Pressure-cook rinsed dry lentils with water to cover for 8 minutes, then quick-release.",
  },
  chickpeas: {
    minutes: 15,
    oven:
      "Drain {amount} of chickpeas, pat dry, season, and roast at 425°F until they start to crisp, about 20 minutes.",
    stovetop: "Drain {amount} of chickpeas and warm them in a skillet with seasoning for 5 minutes.",
    ready: "Drain and rinse {amount} of chickpeas. Warm or eat as is, then season.",
  },
  "cottage-cheese": {
    minutes: 1,
    ready: "Portion {amount} of cottage cheese cold. Season with pepper, or add the warm carb beside it.",
  },
};

export const CARB_COOK: Record<string, CookNotes> = {
  "jasmine-rice": {
    minutes: 20,
    stovetop:
      "Rinse the dry jasmine rice. Simmer 1 part rice to about 1.5 parts water, covered, for 15 minutes, then rest off heat for 10. The plan's gram amounts are cooked weight.",
    microwave:
      "Combine rinsed dry rice and water in a large microwave-safe bowl. Cook on high in 5-minute bursts, covered, until tender, then rest.",
    instantPot: "Rinse the dry rice. Pressure-cook with a 1:1 ratio of water for 4 minutes and let it release for 10.",
  },
  "brown-rice": {
    minutes: 40,
    stovetop:
      "Simmer rinsed dry brown rice in about twice its volume of water, covered, until tender, 35–45 minutes. Plan amounts are cooked weight.",
    instantPot: "Pressure-cook rinsed dry brown rice with water for 22 minutes and natural-release for 10.",
  },
  quinoa: {
    minutes: 20,
    stovetop:
      "Rinse dry quinoa. Simmer in twice its volume of water, covered, for 15 minutes, then rest. Plan amounts are cooked weight.",
  },
  oats: {
    minutes: 8,
    microwave:
      "Microwave rolled oats with water (about 1 part oats to 4 parts water) for 2–3 minutes. Plan amounts are cooked weight.",
    stovetop: "Simmer rolled oats with water for 5 minutes, stirring. Plan amounts are cooked weight.",
  },
  pasta: {
    minutes: 15,
    stovetop:
      "Boil salted water and cook the dry pasta until al dente. Drain. Plan amounts are cooked weight.",
  },
  potato: {
    minutes: 25,
    oven: "Dice the potatoes and roast at 425°F until browned, about 25–30 minutes. Season after they crisp.",
    microwave:
      "Microwave whole potatoes until tender, about 5–8 minutes depending on size, then split and season.",
    instantPot: "Pressure-cook potato chunks with a cup of water for 6 minutes and quick-release.",
  },
  "sweet-potato": {
    minutes: 30,
    oven: "Dice sweet potatoes and roast at 425°F until tender and browned, about 25 minutes.",
    microwave: "Microwave whole sweet potatoes until tender, about 6–8 minutes, then split.",
  },
  bread: {
    minutes: 1,
    ready: "Portion the bread. Toast it the morning you eat it so it doesn't go soft in the fridge.",
  },
  couscous: {
    minutes: 10,
    stovetop:
      "Pour boiling water over the dry couscous (equal volumes), cover 5 minutes, then fluff. Plan amounts are cooked weight.",
  },
  "corn-tortilla": {
    minutes: 5,
    stovetop: "Warm the tortillas in a dry skillet about 30 seconds per side, then portion.",
    microwave: "Wrap the tortillas in a damp towel and microwave for 20–30 seconds.",
  },
};

export function fillAmount(template: string, amount: string, name: string): string {
  return template.replaceAll("{amount}", amount).replaceAll("{name}", name);
}
