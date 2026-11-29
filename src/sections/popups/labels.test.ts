import assert from 'node:assert/strict';
import { test } from 'node:test';

import { audienceOf, ctrOf, frequencyOf, ratioOf, scheduleOf, settingsLine } from './labels.ts';

const audience = {
  who: 'everyone' as const,
  joinedDays: null,
  platform: null,
  minVersion: null,
  maxVersion: null,
  tier: null,
  behaviour: null,
  testersOnly: false,
};

test('says who a pop-up is for in one line', () => {
  assert.equal(audienceOf({ audience }), 'Everyone');
  assert.equal(
    audienceOf({ audience: { ...audience, who: 'new', joinedDays: 3, platform: 'ios', behaviour: { topArea: 'shop' } } }, [{ key: 'shop', label: 'Shop' }]),
    'Joined in the last 3 days · iPhone · spend most time in Shop',
  );
  assert.equal(audienceOf({ audience: { ...audience, testersOnly: true } }), 'Testers and staff only');
});

test('says when and how often', () => {
  const day = (iso: string) => iso.slice(0, 10);
  assert.equal(scheduleOf({ startsAt: null, endsAt: null, weekdays: [], hours: null }, day), 'No end date');
  assert.equal(
    scheduleOf({ startsAt: '2026-12-01T00:00:00Z', endsAt: '2026-12-31T00:00:00Z', weekdays: [5, 6], hours: { from: 18, to: 23 } }, day),
    '2026-12-01 → 2026-12-31 · Sat, Sun · 18:00–23:00',
  );
  assert.equal(frequencyOf({ frequency: { kind: 'cooldown', hours: 6, maxViews: 3, stopAfterTap: true } }), 'Once every 6 hours · at most 3× · stops after a tap');
  assert.equal(frequencyOf({ frequency: { kind: 'daily', hours: null, maxViews: null, stopAfterTap: false } }), 'Once a day');
});

test('says the rules over all of them, and the tap rate', () => {
  const settings = { enabled: true, mode: 'carousel' as const, maxPerOpen: 3, autoAdvanceSeconds: 5, minMinutesBetween: 30, resumeAfterMinutes: 30, newMemberQuietHours: 0 };
  assert.equal(settingsLine(settings), 'On: a carousel of up to 3, moving on every 5s · on launch and after 30 min away · at most one window every 30 min.');
  assert.equal(settingsLine({ ...settings, enabled: false }), 'Switched off — no member sees any pop-up.');
  assert.equal(ctrOf(0, 0), '—');
  assert.equal(ctrOf(200, 7), '3.5%');
  assert.equal(ctrOf(100, 25), '25%');
  assert.equal(ratioOf('9:16'), 9 / 16);
  assert.equal(ratioOf('nonsense'), 4 / 5);
});
