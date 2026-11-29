import assert from 'node:assert/strict';
import { test } from 'node:test';

import { IMAGE_SPECS, asJpegName, folderPathOf, imageTypeOf, joinFolder, judgeSize, nameKeyOf, planUpload, readImageSize } from './names.ts';

/**
 * The panel's copy of the library's naming rules. The API holds the same
 * rules (`media.service.ts`); these check the copy says what the API will,
 * so a batch the panel calls clean is one the API takes.
 */

const file = (name: string, size = 120_000, type = 'image/jpeg') => ({ name, size, type });

test('a name is the same name without its case, extension or folder', () => {
  assert.equal(nameKeyOf('Bottle-750.JPG'), 'bottle-750');
  assert.equal(nameKeyOf('shoes/Nike  Air.png'), 'nike air');
  assert.equal(nameKeyOf('bottle-750'), 'bottle-750');
  // Only an image ending is dropped: `v1.5` is part of the name.
  assert.equal(nameKeyOf('band-v1.5.webp'), 'band-v1.5');
  assert.equal(nameKeyOf('.jpg'), '');
});

test('folders are tidied, not refused', () => {
  assert.equal(folderPathOf('Products/ Running Shoes '), 'products/running-shoes');
  assert.equal(folderPathOf('/'), '');
  assert.equal(folderPathOf('दिवाली 2026'), 'दिवाली-2026');
  assert.equal(joinFolder('products', 'New & Hot'), 'products/new-hot');
});

test('a file with no type is read by its ending', () => {
  assert.equal(imageTypeOf({ name: 'x.webp', type: '' }), 'image/webp');
  assert.equal(imageTypeOf({ name: 'x.jpg', type: 'application/pdf' }), null);
  assert.equal(imageTypeOf({ name: 'x.heic', type: '' }), null);
});

test('a folder upload keeps its folders, under the one it was dropped in', () => {
  const { planned, ignored } = planUpload(
    [
      { file: file('nike.jpg'), path: 'Shoes/Running/nike.jpg' },
      { file: file('.DS_Store', 10, ''), path: 'Shoes/.DS_Store' },
      { file: file('cover.png', 1000, 'image/png'), path: 'Shoes/cover.png' },
    ],
    'catalogue',
  );
  assert.equal(ignored, 1);
  assert.deepEqual(
    planned.map(row => [row.filename, row.folder, row.problem]),
    [
      ['nike.jpg', 'catalogue/shoes/running', null],
      ['cover.png', 'catalogue/shoes', null],
    ],
  );
});

test('the second file of one name in a batch is refused, and says which it clashes with', () => {
  const { planned } = planUpload(
    [
      { file: file('bottle.jpg'), path: 'A/bottle.jpg' },
      { file: file('Bottle.PNG', 1000, 'image/png'), path: 'B/Bottle.PNG' },
    ],
    '',
  );
  assert.equal(planned[0].problem, null);
  assert.match(planned[1].problem ?? '', /Same name as A\/bottle\.jpg/);
});

test('too big, not an image, or too deep says so before anything is sent', () => {
  const { planned } = planUpload(
    [
      { file: file('huge.jpg', 6 * 1024 * 1024), path: 'huge.jpg' },
      { file: file('notes.pdf', 100, 'application/pdf'), path: 'notes.pdf' },
      { file: file('deep.jpg'), path: 'a/b/c/d/e/f/g/deep.jpg' },
    ],
    '',
  );
  assert.match(planned[0].problem ?? '', /^6 MB — the most is 5 MB\.$/);
  assert.equal(planned[1].problem, 'Not a JPEG, PNG or WebP.');
  assert.match(planned[2].problem ?? '', /6 deep/);
});

const png = (width: number, height: number) => {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
};

const jpeg = (width: number, height: number) => {
  const bytes = new Uint8Array(2 + 18 + 19);
  bytes.set([0xff, 0xd8], 0);
  bytes.set([0xff, 0xe0, 0x00, 0x10], 2);
  const view = new DataView(bytes.buffer);
  view.setUint16(20, 0xffc0);
  view.setUint16(22, 17);
  bytes[24] = 8;
  view.setUint16(25, height);
  view.setUint16(27, width);
  return bytes;
};

test('reads a picture size from its header, as the API does', () => {
  assert.deepEqual(readImageSize(png(1080, 1080)), { width: 1080, height: 1080 });
  assert.deepEqual(readImageSize(jpeg(4000, 3000)), { width: 4000, height: 3000 });
  assert.equal(readImageSize(new Uint8Array([1, 2, 3])), null);
});

test('a product photo: square and big enough goes as it is, huge is shrunk, wrong shape is fixed, small is refused', () => {
  const shop = IMAGE_SPECS.shop!;
  assert.deepEqual(judgeSize(shop, { width: 1080, height: 1080 }, 300_000), { kind: 'ok' });
  assert.deepEqual(judgeSize(shop, { width: 1080, height: 1100 }, 300_000), { kind: 'ok' });
  assert.deepEqual(judgeSize(shop, { width: 4000, height: 4000 }, 3_000_000), { kind: 'shrink' });
  assert.deepEqual(judgeSize(shop, { width: 1500, height: 1500 }, 6 * 1024 * 1024), { kind: 'shrink' });
  assert.deepEqual(judgeSize(shop, { width: 1200, height: 800 }, 300_000), { kind: 'reshape', width: 1200, height: 800 });
  const small = judgeSize(shop, { width: 500, height: 500 }, 50_000);
  assert.equal(small.kind, 'small');
  assert.match(small.kind === 'small' ? small.problem : '', /at least 600 × 600/);
});

test('a food photo has its own, smaller floor', () => {
  const food = IMAGE_SPECS.food!;
  assert.deepEqual(judgeSize(food, { width: 300, height: 300 }, 40_000), { kind: 'ok' });
  assert.equal(judgeSize(food, { width: 200, height: 200 }, 20_000).kind, 'small');
  assert.equal(IMAGE_SPECS.promo, undefined);
});

test('a re-drawn picture keeps its name and becomes a JPEG', () => {
  assert.equal(asJpegName('Bottle-750.PNG'), 'Bottle-750.jpg');
  assert.equal(nameKeyOf(asJpegName('Bottle-750.PNG')), nameKeyOf('Bottle-750.PNG'));
});

test('a kind the panel shrinks takes in bigger files', () => {
  const big = { name: 'big.jpg', size: 12 * 1024 * 1024, type: 'image/jpeg' };
  assert.match(planUpload([{ file: big, path: 'big.jpg' }], '').planned[0].problem ?? '', /the most is 5 MB/);
  assert.equal(planUpload([{ file: big, path: 'big.jpg' }], '', 40 * 1024 * 1024).planned[0].problem, null);
});
