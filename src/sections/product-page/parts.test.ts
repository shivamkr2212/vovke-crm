import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  aimOf,
  bannerLinkProblem,
  partRowsToSave,
  readAdSettings,
  readFigures,
  readZones,
  slugList,
  zonesToText,
} from './parts.ts';

test('the highlights are always saved on, and only titled parts keep a heading', () => {
  const rows = partRowsToSave([
    { id: 'details', enabled: false, title: 'About' },
    { id: 'similar', enabled: true, title: '  You may also like  ' },
    { id: 'offers', enabled: false, title: 'Deals' },
    { id: 'recentlyViewed', enabled: true, title: '   ' },
  ]);
  assert.deepEqual(rows, [
    { id: 'details', enabled: true, title: 'About' },
    { id: 'similar', enabled: true, title: 'You may also like' },
    { id: 'offers', enabled: false, title: null },
    { id: 'recentlyViewed', enabled: true, title: null },
  ]);
});

test('a banner link is a screen, a product, a shelf, a department or the web — nothing else', () => {
  for (const ok of ['', 'shop', 'wallet', 'product:tee', 'category:men-shoes', 'department:kids', 'https://vokve.com/sale']) {
    assert.equal(bannerLinkProblem(ok), null, ok);
  }
  for (const bad of ['javascript:alert(1)', 'http://vokve.com', 'product:', 'category:Men Shoes', 'settings']) {
    assert.notEqual(bannerLinkProblem(bad), null, bad);
  }
});

test('figures are whole numbers inside the API’s bounds', () => {
  const good = {
    shelfLimit: '10',
    bannerSeconds: '0',
    reviewsShown: '2',
    questionsShown: '3',
    recentlyViewedDays: '90',
    reviewPhotosMax: '5',
    reviewPhotoMaxKb: '1024',
    reviewReportsToHide: '3',
  };
  assert.deepEqual(readFigures(good), {
    ok: {
      shelfLimit: 10,
      bannerSeconds: 0,
      reviewsShown: 2,
      questionsShown: 3,
      recentlyViewedDays: 90,
      reviewPhotosMax: 5,
      reviewPhotoMaxKb: 1024,
      reviewReportsToHide: 3,
    },
  });
  assert.ok('error' in readFigures({ ...good, reviewPhotosMax: '11' }));
  assert.ok('error' in readFigures({ ...good, reviewPhotoMaxKb: '50' }));
  assert.ok('error' in readFigures({ ...good, reviewReportsToHide: '51' }));
  assert.ok('error' in readFigures({ ...good, shelfLimit: '50' }));
  assert.ok('error' in readFigures({ ...good, bannerSeconds: '2.5' }));
  assert.ok('error' in readFigures({ ...good, recentlyViewedDays: '' }));
});

test('slugs typed with commas or lines come out clean, and the aim reads as a sentence', () => {
  assert.deepEqual(slugList(' Men, kids\nmen ,, sports '), ['men', 'kids', 'sports']);
  assert.equal(aimOf({ departments: [], categories: [], items: [] }), 'Every product');
  assert.equal(aimOf({ departments: ['men'], categories: [], items: ['tee', 'cap'] }), 'departments men · 2 products');
});

test('ad settings: an even gap so an ad never splits a row, and a short tag (D-130)', () => {
  const good = { label: ' Sponsored ', gridEvery: '6', perList: '3', seconds: '5' };
  assert.deepEqual(readAdSettings(good), { ok: { label: 'Sponsored', gridEvery: 6, perList: 3, seconds: 5 } });
  assert.ok('error' in readAdSettings({ ...good, gridEvery: '5' }));
  assert.ok('error' in readAdSettings({ ...good, gridEvery: '0' }));
  assert.ok('error' in readAdSettings({ ...good, label: '' }));
  assert.ok('error' in readAdSettings({ ...good, perList: '11' }));
});

test('delivery zones are typed a line each and read back the same (D-130)', () => {
  const read = readZones('Metro cities | 11, 40 ,56 | 1-3\n\nNorth East | 78,79 | 5 to 8\nSame day | 110001 | 0');
  assert.deepEqual(read, {
    ok: [
      { name: 'Metro cities', pinPrefixes: ['11', '40', '56'], daysMin: 1, daysMax: 3 },
      { name: 'North East', pinPrefixes: ['78', '79'], daysMin: 5, daysMax: 8 },
      { name: 'Same day', pinPrefixes: ['110001'], daysMin: 0, daysMax: 0 },
    ],
  });
  if ('ok' in read) assert.deepEqual(readZones(zonesToText(read.ok)), read);
  assert.deepEqual(readZones('   '), { ok: [] });
  for (const bad of ['Metro | 11', 'Metro | 1a | 1-3', 'Metro | 11 | 4-2', 'Metro | 1234567 | 1-3', 'Metro | 11 | 1-90']) {
    assert.ok('error' in readZones(bad), bad);
  }
});
