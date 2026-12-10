import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FACET_RULES, facetsOf } from './sheet-facets.ts';

/**
 * Key facts, key features and product information from a sheet (D-136):
 * the same `Label | Value` lines the product form takes, a blank cell
 * leaving the product as it is, and a line that cannot be read stopping
 * the row with the reason.
 */

test('a blank cell leaves the product as it is', () => {
  assert.equal(facetsOf('', FACET_RULES.highlights), undefined);
  assert.equal(facetsOf('  \n ; ', FACET_RULES.specs), undefined);
});

test('one entry per line, or per ; — each into the fields the API takes', () => {
  assert.deepEqual(facetsOf('Fabric | 100% Polyester\nFit | Regular Fit', FACET_RULES.highlights), {
    records: [
      { label: 'Fabric', value: '100% Polyester' },
      { label: 'Fit', value: 'Regular Fit' },
    ],
  });
  assert.deepEqual(facetsOf('No-roll head|Stays put; Anti-slip grip | Diamond texture', FACET_RULES.features), {
    records: [
      { title: 'No-roll head', caption: 'Stays put' },
      { title: 'Anti-slip grip', caption: 'Diamond texture' },
    ],
  });
  // A cell saved on Windows.
  assert.deepEqual(facetsOf('Brand | Lifelong\r\nColour | Black\r\n', FACET_RULES.specs), {
    records: [
      { label: 'Brand', value: 'Lifelong' },
      { label: 'Colour', value: 'Black' },
    ],
  });
});

test('a line that is not two parts stops the row and says which line', () => {
  const missing = facetsOf('Fabric | Polyester\nRegular Fit', FACET_RULES.highlights);
  assert.ok(missing && 'error' in missing);
  assert.match(missing.error, /Key facts, entry 2 \(“Regular Fit”\)/);
  assert.match(missing.error, /Label \| Value/);

  const empty = facetsOf('Fabric |', FACET_RULES.highlights);
  assert.ok(empty && 'error' in empty);

  const three = facetsOf('Sport | Cricket | Running', FACET_RULES.specs);
  assert.ok(three && 'error' in three);
});

test('the API’s limits are refused here, by line, before anything travels', () => {
  const many = Array.from({ length: 13 }, (_, at) => `Fact ${at} | Value ${at}`).join('\n');
  const tooMany = facetsOf(many, FACET_RULES.highlights);
  assert.ok(tooMany && 'error' in tooMany);
  assert.match(tooMany.error, /13 entries — the most is 12/);
  // Product information takes twenty.
  const twenty = Array.from({ length: 20 }, (_, at) => `Spec ${at} | Value ${at}`).join('\n');
  const fine = facetsOf(twenty, FACET_RULES.specs);
  assert.ok(fine && 'records' in fine && fine.records.length === 20);

  const long = facetsOf(`Fabric | ${'x'.repeat(121)}`, FACET_RULES.highlights);
  assert.ok(long && 'error' in long);
  assert.match(long.error, /121 characters — the most is 120/);
  // A feature's caption may run to 160.
  const caption = facetsOf(`Breathable | ${'x'.repeat(160)}`, FACET_RULES.features);
  assert.ok(caption && 'records' in caption);
});
