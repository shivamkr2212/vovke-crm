import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dietTypesOf, foodRowOf, type FoodCells } from './food-sheet.ts';

/**
 * A food library row from a sheet (D-141): the Food type column becomes the
 * diets a food suits, a blank figure keeps what the food has, and a cell
 * that cannot be read stops the row instead of becoming 0.
 */

const ROW: FoodCells = {
  name: 'Paneer Bhurji',
  portion: '1 bowl (150 g)',
  calories: '215',
  proteinG: '14',
  carbsG: '6',
  fatsG: '16',
  fiberG: '2',
  dietType: 'Veg',
  sort: '3',
};

const read = (cells: Partial<FoodCells>) => foodRowOf({ ...ROW, ...cells });

test('a full row becomes the API’s body', () => {
  assert.deepEqual(read({}), {
    fields: {
      name: 'Paneer Bhurji',
      portion: '1 bowl (150 g)',
      calories: 215,
      proteinG: 14,
      carbsG: 6,
      fatsG: 16,
      fiberG: 2,
      dietTypes: ['vegetarian', 'eggetarian', 'non_vegetarian'],
      sort: 3,
    },
  });
});

test('Food type is the packet’s mark, read as who may eat it', () => {
  assert.deepEqual(dietTypesOf('Vegan'), { suits: [] });
  assert.deepEqual(dietTypesOf('veg'), { suits: ['vegetarian', 'eggetarian', 'non_vegetarian'] });
  assert.deepEqual(dietTypesOf('Egg'), { suits: ['eggetarian', 'non_vegetarian'] });
  for (const meat of ['Non-veg', 'NON VEG', 'non-vegetarian', 'Nonveg']) {
    assert.deepEqual(dietTypesOf(meat), { suits: ['non_vegetarian'] }, meat);
  }
  assert.deepEqual(dietTypesOf(''), { suits: undefined });
  assert.deepEqual(dietTypesOf(' - '), { suits: undefined });
  assert.match((dietTypesOf('pescatarian') as { error: string }).error, /Vegan, Veg, Egg, Non-veg/);
});

test('blank figures, food type and sort are left out, so the food keeps them', () => {
  assert.deepEqual(read({ proteinG: '', carbsG: '', fatsG: ' ', fiberG: '-', dietType: '', sort: '' }), {
    fields: { name: 'Paneer Bhurji', portion: '1 bowl (150 g)', calories: 215 },
  });
});

test('units in the cell are read; two numbers or words stop the row', () => {
  assert.deepEqual((read({ calories: '104 kcal', proteinG: '3.25 g', fiberG: '0.4g' }) as { fields: Record<string, unknown> }).fields, {
    ...(read({}) as { fields: Record<string, unknown> }).fields,
    calories: 104,
    proteinG: 3.3,
    fiberG: 0.4,
  });
  assert.match((read({ proteinG: '12-15 g' }) as { error: string }).error, /Protein “12-15 g”/);
  assert.match((read({ calories: 'about 200' }) as { error: string }).error, /Calories “about 200”/);
  assert.match((read({ sort: '-2' }) as { error: string }).error, /Sort/);
});

test('the API’s limits are said by line, not as a refused batch', () => {
  assert.match((read({ calories: '5200' }) as { error: string }).error, /5000 kcal most/);
  assert.match((read({ carbsG: '1200' }) as { error: string }).error, /Carbs 1200 g/);
  assert.match((read({ portion: 'p'.repeat(81) }) as { error: string }).error, /portion is 81/);
});

test('a row needs a name, a portion and calories; a blank row is skipped', () => {
  assert.equal(read({ name: '', calories: '', proteinG: '' }), null);
  assert.match((read({ name: '' }) as { error: string }).error, /No name/);
  assert.match((read({ portion: '' }) as { error: string }).error, /No portion/);
  assert.match((read({ calories: '' }) as { error: string }).error, /No calories/);
  assert.deepEqual((read({ calories: '0' }) as { fields: Record<string, unknown> }).fields.calories, 0);
});
