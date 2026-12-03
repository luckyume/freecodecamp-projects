// Recipes live in localStorage under a username-prefixed key, as the
// project hint suggests, so they survive page reloads.

export const STORAGE_KEY = '_luckyume_recipes';

export const SAMPLE_RECIPES = [
  {
    id: 'sample-nasi-goreng',
    name: 'Nasi Goreng',
    ingredients: [
      '3 cups cooked jasmine rice, chilled overnight',
      '2 tbsp vegetable oil',
      '4 shallots, thinly sliced',
      '3 cloves garlic, minced',
      '1–2 red chilies, sliced',
      '1 tsp shrimp paste (terasi), optional',
      '2 tbsp kecap manis (sweet soy sauce)',
      '1 tbsp light soy sauce',
      '2 eggs',
      'Cucumber, tomato and crispy fried shallots, to serve',
    ],
    directions: [
      'Heat the oil in a wok over medium-high heat and fry the shallots, garlic, chilies and shrimp paste until fragrant, about 2 minutes.',
      'Push everything to one side, crack in the eggs and scramble until just set.',
      'Add the cold rice and toss, breaking up any clumps, until every grain is hot.',
      'Stir in the kecap manis and soy sauce and keep tossing until the rice is glossy and lightly caramelized.',
      'Taste, adjust the seasoning and serve with cucumber, tomato and crispy shallots.',
    ],
  },
  {
    id: 'sample-pancakes',
    name: 'Fluffy Buttermilk Pancakes',
    ingredients: [
      '2 cups all-purpose flour',
      '2 tbsp sugar',
      '2 tsp baking powder',
      '1/2 tsp baking soda',
      '1/2 tsp salt',
      '2 cups buttermilk',
      '2 large eggs',
      '3 tbsp melted butter, plus extra for the pan',
    ],
    directions: [
      'Whisk the flour, sugar, baking powder, baking soda and salt in a large bowl.',
      'In another bowl, whisk the buttermilk, eggs and melted butter.',
      'Pour the wet ingredients into the dry ones and stir just until combined; a few lumps are fine.',
      'Let the batter rest for 5 minutes while a lightly buttered pan heats over medium heat.',
      'Cook 1/4 cup of batter per pancake, flipping when bubbles pop on the surface, until golden on both sides.',
    ],
  },
  {
    id: 'sample-aglio-e-olio',
    name: 'Spaghetti Aglio e Olio',
    ingredients: [
      '400 g spaghetti',
      '1/2 cup extra-virgin olive oil',
      '6 cloves garlic, thinly sliced',
      '1/2 tsp red pepper flakes',
      'A handful of fresh parsley, chopped',
      'Salt, to taste',
      'Grated parmesan, to serve (optional)',
    ],
    directions: [
      'Cook the spaghetti in well-salted boiling water until al dente, saving a cup of the pasta water.',
      'Meanwhile, warm the olive oil and garlic in a large pan over low heat until the garlic turns pale gold.',
      'Stir in the red pepper flakes, then add the drained pasta and a splash of pasta water.',
      'Toss until the sauce turns glossy, then finish with parsley and salt.',
    ],
  },
  {
    id: 'sample-guacamole',
    name: 'Classic Guacamole',
    ingredients: [
      '3 ripe avocados',
      '1 lime, juiced',
      '1/2 small red onion, finely diced',
      '1 jalapeño, seeded and minced',
      '1 roma tomato, diced',
      '2 tbsp chopped cilantro',
      '1/2 tsp salt',
    ],
    directions: [
      'Halve the avocados, remove the pits and scoop the flesh into a bowl.',
      'Mash with a fork, leaving it a little chunky, then stir in the lime juice and salt.',
      'Fold in the onion, jalapeño, tomato and cilantro.',
      'Taste, adjust the lime and salt, and serve right away with tortilla chips.',
    ],
  },
];

const copyRecipe = (recipe) => ({
  ...recipe,
  ingredients: [...recipe.ingredients],
  directions: [...recipe.directions],
});

const cloneSamples = () => SAMPLE_RECIPES.map(copyRecipe);

const isStringArray = (value) => Array.isArray(value) && value.every((item) => typeof item === 'string');

function isRecipe(value) {
  return (
    value &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isStringArray(value.ingredients) &&
    (value.directions === undefined || isStringArray(value.directions))
  );
}

/** Reads saved recipes; first-time visitors get the sample recipes. */
export function loadRecipes() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return cloneSamples();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return cloneSamples();
    return parsed.filter(isRecipe).map((recipe) => ({ ...recipe, directions: recipe.directions ?? [] }));
  } catch {
    return cloneSamples();
  }
}

/** Returns false when the browser refuses to store data (private mode, quota). */
export function saveRecipes(recipes) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
    return true;
  } catch {
    return false;
  }
}

export function createId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
