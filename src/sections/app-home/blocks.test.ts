import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HOME_BLOCKS, blockOf, moveRow, normaliseRows, rowsOf, rowsToSave, type HomeRow } from './blocks.ts';

const shipped: HomeRow[] = HOME_BLOCKS.map(block => ({ id: block.id, enabled: true, title: block.titled ? block.label : null }));
const ids = (rows: HomeRow[]) => rows.map(row => row.id);

test('a saved list keeps its order, and a block it leaves out follows its shipped neighbour', () => {
  const saved = shipped.filter(row => row.id !== 'foods' && row.id !== 'products').reverse();
  const rows = normaliseRows(saved, shipped);
  assert.equal(rows.length, shipped.length);
  // foods ships after challenges, products after hydration: each lands after that block.
  assert.equal(ids(rows)[ids(rows).indexOf('challenges') + 1], 'foods');
  assert.equal(ids(rows)[ids(rows).indexOf('hydration') + 1], 'products');
  // Unknown and repeated ids are dropped rather than drawn.
  assert.deepEqual(ids(normaliseRows([{ id: 'stories', enabled: true, title: null }, ...shipped, shipped[0]!], shipped)), ids(shipped));
});

test('moving a row stops at either end', () => {
  assert.deepEqual(ids(moveRow(shipped, 0, -1)), ids(shipped));
  assert.deepEqual(ids(moveRow(shipped, shipped.length - 1, 1)), ids(shipped));
  assert.deepEqual(ids(moveRow(shipped, 1, -1)).slice(0, 2), [shipped[1]!.id, shipped[0]!.id]);
});

test('what is sent: headings trimmed, empty means the default, none on a block with its own', () => {
  const rows = rowsToSave([
    { id: 'products', enabled: true, title: '  Spend your coins  ' },
    { id: 'foods', enabled: false, title: '   ' },
    { id: 'hydration', enabled: true, title: 'Water' },
  ]);
  assert.deepEqual(rows, [
    { id: 'products', enabled: true, title: 'Spend your coins' },
    { id: 'foods', enabled: false, title: null },
    { id: 'hydration', enabled: true, title: null },
  ]);
});

test('a list off the API is read defensively, and an unknown block still has a name', () => {
  assert.deepEqual(rowsOf(null), []);
  assert.deepEqual(rowsOf([{ id: 'stepGoal', enabled: true }, { id: 7 }, 'x']), [{ id: 'stepGoal', enabled: true, title: null }]);
  assert.equal(blockOf('stories').label, 'stories');
});
