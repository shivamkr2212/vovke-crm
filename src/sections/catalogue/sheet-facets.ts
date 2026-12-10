/**
 * The product page's facts from a sheet cell (D-136).
 *
 * Key facts, key features and product information are lists of two short
 * strings each — `Fabric | 100% Polyester`. A sheet carries them the way the
 * product form does: one per line, the two parts split by `|`. A new line
 * inside a spreadsheet cell is Alt+Enter, which not everybody knows, so `;`
 * separates entries too.
 *
 * No imports on purpose: `node --test` runs this file as it is.
 */

export interface FacetRule {
  /** What the column is called in the refusal — "Key facts". */
  label: string;
  /** The two field names the API takes — `['label', 'value']`. */
  fields: readonly [string, string];
  /** How the two parts are written, for the refusal — "Label | Value". */
  shape: string;
  /** The most entries one product may carry. */
  most: number;
  /** The longest each part may be. */
  longest: readonly [number, number];
}

/** The API's own limits (`facet`, `feature` and `itemBody` in vokve-backend's `admin/catalogue.service.ts`). */
export const FACET_RULES = {
  highlights: { label: 'Key facts', fields: ['label', 'value'], shape: 'Label | Value', most: 12, longest: [60, 120] },
  features: { label: 'Key features', fields: ['title', 'caption'], shape: 'Title | Caption', most: 12, longest: [60, 160] },
  specs: { label: 'Product information', fields: ['label', 'value'], shape: 'Label | Value', most: 20, longest: [60, 120] },
} as const satisfies Record<string, FacetRule>;

/**
 * One cell as the API's records, or the reason it cannot be.
 *
 * Blank is `undefined`: the product keeps the facts it has, the same as
 * every other blank cell in a catalogue sheet. A line that is not two parts
 * stops the row rather than being dropped, since a product page missing one
 * of its facts is found by a member, not by whoever imported it.
 */
export function facetsOf(
  raw: string,
  rule: FacetRule,
): { records: Record<string, string>[] } | { error: string } | undefined {
  const lines = raw
    .split(/\r?\n|;/)
    .map(line => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return undefined;
  if (lines.length > rule.most) {
    return { error: `${rule.label} has ${lines.length} entries — the most is ${rule.most}.` };
  }

  const records: Record<string, string>[] = [];
  for (const [index, line] of lines.entries()) {
    const parts = line.split('|').map(part => part.trim());
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return {
        error: `${rule.label}, entry ${index + 1} (“${line}”): write it as ${rule.shape} — two parts with one | between them.`,
      };
    }
    for (const at of [0, 1] as const) {
      if (parts[at].length > rule.longest[at]) {
        return {
          error: `${rule.label}, entry ${index + 1}: “${parts[at].slice(0, 30)}…” is ${parts[at].length} characters — the most is ${rule.longest[at]}.`,
        };
      }
    }
    records.push({ [rule.fields[0]]: parts[0], [rule.fields[1]]: parts[1] });
  }
  return { records };
}
