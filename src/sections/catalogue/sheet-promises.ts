/**
 * A product's promises and label facts from a sheet row (D-130, D-138).
 *
 * The product page's "Delivery, returns and warranty" and "Manufacturer
 * info": who sells it, how many days it may go back, the extra days it takes
 * to ship, its warranty, and the six facts a packet's label prints. Every
 * one of them is a cell somebody types, and every one of them used to be
 * dropped without a word when the importer could not read it — a return
 * window of "7-10 days" left the product on the shop's window, a warranty's
 * terms with no warranty line beside them vanished. Here a cell that cannot
 * be read stops the row with the reason, the way a bad key fact does.
 *
 * A blank cell leaves the product as it is, as everywhere in a catalogue
 * sheet, and a cell holding only a dash counts as blank: it is how a sheet
 * writes "nothing here". The words that clear something are spelled out —
 * `shop` puts the seller and the return window back on the shop's own, and
 * `No warranty` takes the warranty off the page.
 *
 * The limits are the API's (`itemBody` in vokve-backend's
 * `admin/catalogue.service.ts`). No imports on purpose: `node --test` runs
 * this file as it is.
 */

export interface PromiseCells {
  sellerName: string;
  returnDays: string;
  handlingDays: string;
  warranty: string;
  warrantyDetails: string;
  manufacturer: string;
  packer: string;
  importer: string;
  countryOfOrigin: string;
  genericName: string;
  netQuantity: string;
}

/** The six label facts, with the column a refusal names and the API's longest. */
export const MAKER_CELLS = [
  { key: 'genericName', column: 'Generic name', longest: 80 },
  { key: 'netQuantity', column: 'Net quantity', longest: 60 },
  { key: 'countryOfOrigin', column: 'Country of origin', longest: 60 },
  { key: 'manufacturer', column: 'Manufactured by', longest: 300 },
  { key: 'packer', column: 'Packed by', longest: 300 },
  { key: 'importer', column: 'Imported by', longest: 300 },
] as const;

const SELLER_LONGEST = 80;
const RETURN_DAYS_MOST = 365;
const HANDLING_DAYS_MOST = 60;
const WARRANTY_LONGEST = 80;
const WARRANTY_DETAILS_LONGEST = 1000;

/** A cell with its edges trimmed, and a lone dash read as the blank it means. */
const cell = (raw: string): string => {
  const value = raw.trim();
  return /^[-–—]+$/.test(value) ? '' : value;
};

/** For matching a cell against words: lower case, letters and digits only. */
const words = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** "Back to the shop's own" — the seller and the return window. */
const SHOP = new Set(['shop', 'default', 'standard', 'shop default', 'shops', 'shop s', 'shop s own', 'same as shop']);

/** "Cannot be returned." */
const NO_RETURN = new Set([
  'no',
  'none',
  'nil',
  'no return',
  'no returns',
  'not returnable',
  'non returnable',
  'no return policy',
]);

/** "Carries no warranty" — takes it off the product page. */
const NO_WARRANTY = new Set(['no', 'none', 'nil', 'na', 'n a', 'not applicable', 'no warranty', 'without warranty']);

/** "No extra days." */
const NO_EXTRA = new Set(['no', 'none', 'nil', 'na', 'n a']);

/**
 * A whole number of days from a cell — "7", "7 days", "10 Days" — or null
 * when it is anything else: "7-10 days" is two numbers, and guessing which
 * one somebody meant is how a member is promised the wrong date.
 */
function daysIn(value: string): number | null {
  const match = /^(\d{1,4})(?:\.0+)?\s*(?:d|day|days)?\.?$/i.exec(value.replace(/,/g, '').trim());
  return match ? Number(match[1]) : null;
}

/**
 * The row's promises and label facts, as fields to spread into the API's
 * item body — or the reason the row cannot be imported.
 */
export function promisesOf(cells: PromiseCells): { fields: Record<string, unknown> } | { error: string } {
  const fields: Record<string, unknown> = {};

  // Sold by.
  const seller = cell(cells.sellerName);
  if (seller) {
    if (SHOP.has(words(seller))) fields.sellerName = null;
    else if (seller.length > SELLER_LONGEST) {
      return { error: `Sold by is ${seller.length} characters — the most is ${SELLER_LONGEST}.` };
    } else fields.sellerName = seller;
  }

  // Return days: 0 is "No return", null the shop's window.
  const returns = cell(cells.returnDays);
  if (returns) {
    const said = words(returns);
    const days = daysIn(returns);
    if (NO_RETURN.has(said)) fields.returnDays = 0;
    else if (SHOP.has(said)) fields.returnDays = null;
    else if (days === null) {
      return {
        error: `Return days “${returns}”: write one number of days (7), 0 or No return for not returnable, or shop for the shop’s own.`,
      };
    } else if (days > RETURN_DAYS_MOST) {
      return { error: `Return days ${days} is past the ${RETURN_DAYS_MOST}-day most.` };
    } else fields.returnDays = days;
  }

  // Extra days to ship.
  const extra = cell(cells.handlingDays);
  if (extra) {
    const days = NO_EXTRA.has(words(extra)) ? 0 : daysIn(extra);
    if (days === null) {
      return { error: `Extra days to ship “${extra}”: write one number of days (2), or 0 for none.` };
    }
    if (days > HANDLING_DAYS_MOST) {
      return { error: `Extra days to ship ${days} is past the ${HANDLING_DAYS_MOST}-day most.` };
    }
    fields.handlingDays = days;
  }

  // Warranty: the line and its terms travel together.
  const warranty = cell(cells.warranty);
  const details = cell(cells.warrantyDetails);
  if (warranty && NO_WARRANTY.has(words(warranty))) {
    if (details) {
      return { error: `Warranty says “${warranty}” but Warranty details has text — clear one of the two.` };
    }
    fields.warranty = null;
  } else if (warranty) {
    if (warranty.length > WARRANTY_LONGEST) {
      return {
        error: `Warranty is ${warranty.length} characters — the most is ${WARRANTY_LONGEST}. Put the terms in Warranty details.`,
      };
    }
    if (details.length > WARRANTY_DETAILS_LONGEST) {
      return { error: `Warranty details is ${details.length} characters — the most is ${WARRANTY_DETAILS_LONGEST}.` };
    }
    fields.warranty = { summary: warranty, details: details || null };
  } else if (details) {
    return {
      error: 'Warranty details needs a Warranty line beside it — the one-line summary, like 1 year manufacturer warranty.',
    };
  }

  // The label facts: one block on the API, so any one cell writes all six.
  const maker: Record<string, string | null> = {};
  for (const { key, column, longest } of MAKER_CELLS) {
    const value = cell(cells[key]);
    if (value.length > longest) return { error: `${column} is ${value.length} characters — the most is ${longest}.` };
    maker[key] = value || null;
  }
  if (Object.values(maker).some(Boolean)) fields.manufacturerInfo = maker;

  return { fields };
}
