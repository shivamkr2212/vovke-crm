import assert from 'node:assert/strict';
import { test } from 'node:test';

import { promisesOf, type PromiseCells } from './sheet-promises.ts';

/**
 * Delivery, returns, warranty and the label facts from a sheet (D-138): a
 * blank cell leaves the product as it is, the clearing words are spelled
 * out, and a cell that cannot be read stops the row instead of vanishing.
 */

const BLANK: PromiseCells = {
  sellerName: '',
  returnDays: '',
  handlingDays: '',
  warranty: '',
  warrantyDetails: '',
  manufacturer: '',
  packer: '',
  importer: '',
  countryOfOrigin: '',
  genericName: '',
  netQuantity: '',
};

const read = (cells: Partial<PromiseCells>) => promisesOf({ ...BLANK, ...cells });

test('blank cells — and lone dashes — leave the product as it is', () => {
  assert.deepEqual(read({}), { fields: {} });
  assert.deepEqual(read({ sellerName: ' - ', returnDays: '—', warranty: '–', manufacturer: '--' }), { fields: {} });
});

test('a full row becomes the fields the API takes', () => {
  assert.deepEqual(
    read({
      sellerName: 'Vokve Retail',
      returnDays: '10 days',
      handlingDays: '2',
      warranty: '1 year manufacturer warranty',
      warrantyDetails: 'Covers manufacturing defects.',
      manufacturer: 'Lifelong Online Retail Pvt. Ltd., Gurugram',
      countryOfOrigin: 'India',
      genericName: 'Dumbbell',
      netQuantity: '2 Pieces',
    }),
    {
      fields: {
        sellerName: 'Vokve Retail',
        returnDays: 10,
        handlingDays: 2,
        warranty: { summary: '1 year manufacturer warranty', details: 'Covers manufacturing defects.' },
        manufacturerInfo: {
          genericName: 'Dumbbell',
          netQuantity: '2 Pieces',
          countryOfOrigin: 'India',
          manufacturer: 'Lifelong Online Retail Pvt. Ltd., Gurugram',
          packer: null,
          importer: null,
        },
      },
    },
  );
});

test('return days: a number, No return, or the shop’s own', () => {
  assert.deepEqual(read({ returnDays: '7' }), { fields: { returnDays: 7 } });
  assert.deepEqual(read({ returnDays: '0' }), { fields: { returnDays: 0 } });
  for (const none of ['No return', 'Non-returnable', 'not returnable', 'NO']) {
    assert.deepEqual(read({ returnDays: none }), { fields: { returnDays: 0 } }, none);
  }
  for (const shop of ['shop', 'Default', "shop's own"]) {
    assert.deepEqual(read({ returnDays: shop }), { fields: { returnDays: null } }, shop);
  }
});

test('a return window it cannot read stops the row rather than vanishing', () => {
  for (const bad of ['7-10 days', 'yes', 'a week', '400']) {
    const result = read({ returnDays: bad });
    assert.ok('error' in result, bad);
    assert.match(result.error, /Return days/);
  }
});

test('extra days to ship: a number up to 60, none for 0', () => {
  assert.deepEqual(read({ handlingDays: '3 days' }), { fields: { handlingDays: 3 } });
  assert.deepEqual(read({ handlingDays: 'none' }), { fields: { handlingDays: 0 } });
  assert.ok('error' in read({ handlingDays: '2-3' }));
  assert.ok('error' in read({ handlingDays: '61' }));
});

test('sold by: a name, or shop for the shop’s seller', () => {
  assert.deepEqual(read({ sellerName: 'shop' }), { fields: { sellerName: null } });
  assert.ok('error' in read({ sellerName: 'x'.repeat(81) }));
});

test('No warranty takes it off the page; terms need a warranty line', () => {
  for (const none of ['No warranty', 'none', 'N/A', 'Not applicable']) {
    assert.deepEqual(read({ warranty: none }), { fields: { warranty: null } }, none);
  }
  assert.deepEqual(read({ warranty: '6 months warranty' }), {
    fields: { warranty: { summary: '6 months warranty', details: null } },
  });
  assert.match((read({ warrantyDetails: 'Covers defects.' }) as { error: string }).error, /needs a Warranty line/);
  assert.match(
    (read({ warranty: 'No warranty', warrantyDetails: 'Covers defects.' }) as { error: string }).error,
    /clear one of the two/,
  );
  assert.match((read({ warranty: 'w'.repeat(81) }) as { error: string }).error, /Warranty details/);
});

test('one label fact writes the block, the rest as blanks; too long is refused', () => {
  assert.deepEqual(read({ countryOfOrigin: 'India' }), {
    fields: {
      manufacturerInfo: {
        genericName: null,
        netQuantity: null,
        countryOfOrigin: 'India',
        manufacturer: null,
        packer: null,
        importer: null,
      },
    },
  });
  assert.match((read({ netQuantity: 'n'.repeat(61) }) as { error: string }).error, /Net quantity is 61 characters/);
});
