/**
 * One food library row from a sheet, checked the way the API will (D-141).
 *
 * The food import used to read what it could and quietly make the rest up:
 * "12-15 g" of protein became 0, a blank fibre cell wrote 0 over the figure
 * a food already had, a blank portion became "1 serving" — so every number
 * on the row was suddenly for a different amount — and a sheet had no way
 * to say which diets a food suits at all, so an imported chicken curry was
 * offered to vegetarians until somebody ticked it by hand (N12). Here a cell
 * that cannot be read stops its row with the reason, and a blank figure
 * leaves the food as it is, as in a product sheet.
 *
 * The limits are the API's (`adminFoodBody` in vokve-backend's
 * `nutrition/admin.schemas.ts`). No imports on purpose: `node --test` runs
 * this file as it is.
 */

export type DietType = 'vegetarian' | 'vegan' | 'eggetarian' | 'non_vegetarian';

/**
 * A Food type cell — the mark on an Indian food packet — as the diets the
 * food suits. Who may eat it, not what it is: a vegetarian dish suits
 * vegetarians, egg-eaters and meat-eaters alike, and a plant food suits
 * everyone, which the API spells as an empty list.
 */
const FOOD_TYPES: { words: string[]; suits: DietType[]; label: string }[] = [
  { words: ['vegan', 'plant', 'plant based', 'all', 'any', 'everyone'], suits: [], label: 'Vegan' },
  {
    words: ['veg', 'vegetarian', 'veggie', 'pure veg', 'green'],
    suits: ['vegetarian', 'eggetarian', 'non_vegetarian'],
    label: 'Veg',
  },
  { words: ['egg', 'eggetarian', 'eggitarian', 'contains egg', 'has egg'], suits: ['eggetarian', 'non_vegetarian'], label: 'Egg' },
  {
    words: ['non veg', 'nonveg', 'non vegetarian', 'nonvegetarian', 'meat', 'red'],
    suits: ['non_vegetarian'],
    label: 'Non-veg',
  },
];

const words = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** A cell with its edges trimmed, and a lone dash read as the blank it means. */
const cell = (raw: string): string => {
  const value = raw.trim();
  return /^[-–—]+$/.test(value) ? '' : value;
};

/**
 * The diets a Food type cell says the food suits, `undefined` for a blank
 * cell (the food keeps its tags; a new one suits everyone), or the reason.
 */
export function dietTypesOf(raw: string): { suits: DietType[] | undefined } | { error: string } {
  const value = cell(raw);
  if (!value) return { suits: undefined };
  const said = words(value);
  const type = FOOD_TYPES.find(entry => entry.words.includes(said));
  if (!type) {
    return {
      error: `Food type “${value}”: write one of ${FOOD_TYPES.map(entry => entry.label).join(', ')}.`,
    };
  }
  return { suits: [...type.suits] };
}

/**
 * One figure from a cell — "104", "104 kcal", "3.2 g", "1,040" — or null
 * when it is two numbers or words: "12-15 g" could be either, and the diary
 * adds up whichever was guessed.
 */
function amountIn(value: string): number | null {
  const match = /^(\d+(?:\.\d+)?|\.\d+)\s*(?:g|gm|gms|gram|grams|kcal|cal|cals|calorie|calories)?\.?$/i.exec(
    value.replace(/,/g, '').trim(),
  );
  return match ? Number(match[1]) : null;
}

export interface FoodCells {
  name: string;
  portion: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatsG: string;
  fiberG: string;
  dietType: string;
  sort: string;
}

const MACROS = [
  { key: 'proteinG', column: 'Protein' },
  { key: 'carbsG', column: 'Carbs' },
  { key: 'fatsG', column: 'Fat' },
  { key: 'fiberG', column: 'Fibre' },
] as const;

const NAME_LONGEST = 120;
const PORTION_LONGEST = 80;
const CALORIES_MOST = 5000;
const GRAMS_MOST = 1000;
const SORT_MOST = 9999;

/**
 * The row's name, portion, figures, diets and order as the API's body, or
 * the reason the row cannot be imported. A blank row is `null` — a sheet's
 * trailing rows are often blank but present — while a row with figures and
 * no name is a real mistake.
 */
export function foodRowOf(cells: FoodCells): { fields: Record<string, unknown> } | { error: string } | null {
  const name = cell(cells.name);
  const caloriesRaw = cell(cells.calories);
  if (!name) return caloriesRaw ? { error: 'No name in this row.' } : null;
  if (name.length > NAME_LONGEST) return { error: `The name is ${name.length} characters — the most is ${NAME_LONGEST}.` };

  // The figures are for this much: without it they are for nothing, and a
  // re-import writing "1 serving" over a real portion would change them all.
  const portion = cell(cells.portion);
  if (!portion) return { error: 'No portion — the figures are for how much? Write it like 1 bowl (150 g).' };
  if (portion.length > PORTION_LONGEST) {
    return { error: `The portion is ${portion.length} characters — the most is ${PORTION_LONGEST}.` };
  }

  if (!caloriesRaw) return { error: 'No calories — it is the one figure the whole diary adds up.' };
  const calories = amountIn(caloriesRaw);
  if (calories === null) return { error: `Calories “${caloriesRaw}”: write one number, like 104.` };
  if (calories > CALORIES_MOST) return { error: `${calories} kcal is past the ${CALORIES_MOST} kcal most for one portion.` };

  const fields: Record<string, unknown> = { name, portion, calories: Math.round(calories) };

  for (const { key, column } of MACROS) {
    const raw = cell(cells[key]);
    if (!raw) continue; // Blank keeps the figure the food has; a new food starts at 0.
    const grams = amountIn(raw);
    if (grams === null) return { error: `${column} “${raw}”: write one number of grams, like 3.2.` };
    if (grams > GRAMS_MOST) return { error: `${column} ${grams} g is past the ${GRAMS_MOST} g most.` };
    fields[key] = Math.round(grams * 10) / 10;
  }

  const diet = dietTypesOf(cells.dietType);
  if ('error' in diet) return diet;
  if (diet.suits !== undefined) fields.dietTypes = diet.suits;

  const sortRaw = cell(cells.sort);
  if (sortRaw) {
    const sort = /^\d{1,4}$/.test(sortRaw) ? Number(sortRaw) : null;
    if (sort === null || sort > SORT_MOST) return { error: `Sort “${sortRaw}”: a whole number from 0 to ${SORT_MOST}.` };
    fields.sort = sort;
  }

  return { fields };
}
