import type { ToolMeta } from '../../kit/types';

/** Preset of Unit converter: opens on cooking measures. */
export const meta: ToolMeta = {
  slug: 'cooking-converter',
  added: '2026-12-04',
  name: 'Cooking measurement converter',
  category: 'everyday',
  base: 'unit-converter',
  preset: { cat: 'cooking' },
  summary: 'Convert cups, tablespoons, teaspoons, fluid ounces and millilitres for recipes, with US, metric and Australian spoons.',
  keywords: ['cooking converter', 'cups to ml', 'tablespoons to ml', 'teaspoons to ml', 'recipe converter', 'ml to cups', 'baking conversion'],
  wave: 1,
  steps: ['Type the amount from the recipe.', 'Pick the measure it uses and the one you want, such as US cups to millilitres.', 'Read the result, or see it in every measure in the table.'],
  faq: [
    { q: 'Which cup should I pick?', a: 'US recipes use the US cup (about 236.59 mL). Many other recipes use the metric cup of 250 mL. Both are listed by name.' },
    { q: 'Does it convert grams of flour to cups?', a: 'No. This converts volume to volume. Grams are a weight, and how many grams fill a cup depends on the ingredient.' },
    { q: 'Why is there an Australian tablespoon?', a: 'Australian recipes use a 20 mL tablespoon, while US and metric tablespoons hold about 15 mL. Picking the wrong one changes the amount by a third.' },
  ],
};
