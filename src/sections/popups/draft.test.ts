import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bodyOf, draftOf } from './draft.ts';

const none = { startsLocal: '', endsLocal: '' };
const instant = (local: string) => `${local}:00.000Z`;

test('a new draft sends what the API takes: a live picture pop-up, once a day, no rules it did not ask for', () => {
  const body = bodyOf({ ...draftOf(undefined, none), name: '  Winter sale  ', imageUrl: 'https://cdn.example.com/a.jpg' }, instant);
  assert.equal(body.name, 'Winter sale');
  assert.equal(body.layout, 'image');
  assert.equal(body.enabled, true);
  assert.equal(body.link, null);
  assert.equal(body.dismissLabel, null);
  assert.equal(body.emoji, null);
  assert.deepEqual(body.weekdays, []);
  assert.equal(body.hours, null);
  assert.equal(body.startsAt, null);
  assert.deepEqual(body.audience, {
    who: 'everyone', joinedDays: null, platform: null, minVersion: null, maxVersion: null, tier: null, behaviour: null, testersOnly: false,
  });
  assert.deepEqual(body.frequency, { kind: 'daily', hours: null, maxViews: null, stopAfterTap: true });
  assert.equal(body.maxImpressions, null);
});

test('links, behaviour, hours and dates come out in the API’s own shapes', () => {
  const draft = draftOf(undefined, { startsLocal: '2026-12-01T09:00', endsLocal: '' });
  const body = bodyOf(
    {
      ...draft,
      name: 'Shoes',
      layout: 'card',
      title: 'Hi',
      dismissLabel: 'Not now',
      linkKind: 'product',
      linkProduct: ' bottle-750 ',
      behaviour: { days: 30, topArea: 'shop', screen: '' },
      allDay: false,
      hourFrom: 22,
      hourTo: 2,
      weekdays: [5, 6, 0],
      who: 'new',
      joinedDays: 'x',
      frequencyKind: 'cooldown',
      frequencyHours: '6',
      maxImpressions: '5000',
      sponsorOn: true,
      sponsorName: ' Acme ',
    },
    instant,
  );
  assert.equal(body.link, 'product:bottle-750');
  assert.equal(body.startsAt, '2026-12-01T09:00:00.000Z');
  assert.deepEqual(body.hours, { from: 22, to: 2 });
  assert.deepEqual(body.weekdays, [0, 5, 6]);
  assert.deepEqual(body.audience.behaviour, { topArea: 'shop', days: 30 });
  assert.equal(body.audience.joinedDays, 7);
  assert.deepEqual(body.frequency, { kind: 'cooldown', hours: 6, maxViews: null, stopAfterTap: true });
  assert.equal(body.maxImpressions, 5000);
  assert.deepEqual(body.sponsor, { on: true, name: 'Acme' });
  assert.equal(body.dismissLabel, 'Not now');
  assert.equal(body.emoji, '🎁');
  // A web address and a screen.
  assert.equal(bodyOf({ ...draft, linkKind: 'web', linkWeb: ' https://acme.example ' }, instant).link, 'https://acme.example');
  assert.equal(bodyOf({ ...draft, linkKind: 'screen', linkScreen: 'wallet' }, instant).link, 'wallet');
});

test('a saved pop-up reads back into the same draft it was written from', () => {
  const saved = draftOf(
    {
      link: 'https://acme.example/x',
      layout: 'image',
      weekdays: [1],
      hours: { from: 9, to: 21 },
      audience: { who: 'existing', joinedDays: 30, platform: 'ios', minVersion: '1.4', maxVersion: null, tier: null, behaviour: null, testersOnly: true },
      frequency: { kind: 'every_open', hours: null, maxViews: 3, stopAfterTap: false },
      display: { delaySeconds: 2, closeAfterSeconds: 3, backdropCloses: false, allowNeverAgain: true },
      sponsor: { on: false, name: null },
    } as never,
    none,
  );
  assert.equal(saved.linkKind, 'web');
  assert.equal(saved.allDay, false);
  assert.equal(saved.joinedDays, '30');
  assert.equal(saved.maxViews, '3');
  assert.equal(saved.closeAfterSeconds, 3);
});
