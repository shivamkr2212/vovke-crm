/**
 * The blocks of the app's Home screen (RULES P23), in the panel's words.
 *
 * The order, the switches and the headings are the server's
 * (`home.sections`); what each block *is* lives here, because the panel is
 * the only place it needs saying. A block the server knows and this list
 * does not is still shown — under its id — so a newer API never hides a
 * block from the page that moves it.
 */
export type HomeBlock = {
  id: string;
  label: string;
  /** What a member sees, and when it is left out on its own. */
  shows: string;
  /** Drawn under a heading the operator words. */
  titled: boolean;
};

export const HOME_BLOCKS: readonly HomeBlock[] = [
  { id: 'stepGoal', label: 'Today’s steps', shows: 'The step ring: today’s verified steps against the goal, and Edit goal.', titled: false },
  { id: 'activity', label: 'Distance · active minutes · calories', shows: 'Today’s three figures, and the way into Analysis.', titled: false },
  {
    id: 'savingFor',
    label: 'Saving for',
    shows: 'Coin bars towards the wishlist. Only for a member who saved something that takes coins.',
    titled: false,
  },
  { id: 'weeklySteps', label: '7-day step chart', shows: 'The last seven days; a day pressed opens Analysis on it.', titled: false },
  { id: 'quickActions', label: 'Shortcuts', shows: 'Challenges, Nutrition, Health check-up and Streaks tiles.', titled: false },
  {
    id: 'challenges',
    label: 'Your challenges',
    shows: 'The running challenges, unfinished first, two at most, with View All. Left out when nothing is running.',
    titled: true,
  },
  {
    id: 'foods',
    label: 'Recommended food',
    shows:
      'What to eat next for the gap in the member’s day — protein, carbs, fats or calories — from the food library, only foods that suit their diet. A tap puts it on a meal to save. Left out when the day’s calories are met.',
    titled: true,
  },
  { id: 'hydration', label: 'Water', shows: 'Today’s water against the goal, with the quick-add buttons.', titled: false },
  {
    id: 'products',
    label: 'Recommended products',
    shows:
      'Products picked for the member — shelves they buy from, what their coins cover today, deals and featured items — never what they already bought or saved. Left out when there is nothing to pick.',
    titled: true,
  },
  {
    id: 'leaderboard',
    label: 'Leaderboard place',
    shows: 'The member’s place on this week’s board, or how to get on it. Opens the board.',
    titled: true,
  },
  { id: 'motivation', label: 'Motivation line', shows: 'The day’s line from Quotes & tips.', titled: false },
];

export type HomeRow = { id: string; enabled: boolean; title: string | null };

/** The most a heading may hold — one line on a small phone. The API refuses more. */
export const HOME_TITLE_MAX = 40;

export const blockOf = (id: string): HomeBlock =>
  HOME_BLOCKS.find(block => block.id === id) ?? { id, label: id, shows: 'A block this page does not describe yet.', titled: true };

const isRow = (value: unknown): value is HomeRow =>
  value !== null &&
  typeof value === 'object' &&
  typeof (value as HomeRow).id === 'string' &&
  typeof (value as HomeRow).enabled === 'boolean';

/** A list as it came off the API, with anything malformed dropped. */
export function rowsOf(value: unknown): HomeRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRow).map(row => ({ id: row.id, enabled: row.enabled, title: typeof row.title === 'string' ? row.title : null }));
}

/**
 * The saved list as the app draws it: every block the code ships, the ones
 * the saved list leaves out put after the nearest block that comes before
 * them in the shipped list. The API does the same on every read
 * (`normaliseHomeSections`), so the page shows the order the phones show.
 */
export function normaliseRows(stored: readonly HomeRow[], shipped: readonly HomeRow[]): HomeRow[] {
  const known = new Set(shipped.map(row => row.id));
  const rows: HomeRow[] = [];
  const seen = new Set<string>();
  for (const row of stored) {
    if (!known.has(row.id) || seen.has(row.id)) continue;
    seen.add(row.id);
    rows.push({ ...row });
  }
  shipped.forEach((row, index) => {
    if (seen.has(row.id)) return;
    const before = shipped
      .slice(0, index)
      .map(entry => entry.id)
      .reverse()
      .find(id => seen.has(id));
    const at = before === undefined ? 0 : rows.findIndex(entry => entry.id === before) + 1;
    rows.splice(at, 0, { ...row });
    seen.add(row.id);
  });
  return rows;
}

/** The list with one row moved up (−1) or down (+1); unchanged at either end. */
export function moveRow(rows: readonly HomeRow[], index: number, delta: -1 | 1): HomeRow[] {
  const to = index + delta;
  if (index < 0 || index >= rows.length || to < 0 || to >= rows.length) return [...rows];
  const next = [...rows];
  const [row] = next.splice(index, 1);
  next.splice(to, 0, row!);
  return next;
}

/**
 * What is sent: headings trimmed, an empty one sent as null (the shipped
 * heading), and none at all on a block that carries its own.
 */
export function rowsToSave(rows: readonly HomeRow[]): HomeRow[] {
  return rows.map(row => {
    const title = row.title?.trim() ?? '';
    return { id: row.id, enabled: row.enabled, title: blockOf(row.id).titled && title ? title : null };
  });
}
