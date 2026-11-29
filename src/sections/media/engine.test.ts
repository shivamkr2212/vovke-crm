import assert from 'node:assert/strict';
import { test } from 'node:test';

import { UploadEngine, type UploadItem } from './engine.ts';
import type { UploadAnswer } from './send.ts';

/**
 * The upload queue on its own: no browser, no network. The sender is a
 * stand-in that answers when the test says so, which is what lets these
 * check how many go at once and what each answer leaves on the list.
 */

const item = (id: string, over: Partial<UploadItem> = {}): UploadItem => ({
  id,
  filename: `${id}.jpg`,
  folder: '',
  size: 1000,
  kind: 'shop',
  contentType: 'image/jpeg',
  status: 'queued',
  progress: 0,
  message: null,
  preview: null,
  replaceId: null,
  existing: null,
  replaced: false,
  attempts: 0,
  fix: null,
  note: null,
  ...over,
});

const asset = (id: string) => ({
  id,
  key: `shop/${id}.jpg`,
  url: `https://cdn.test/${id}.jpg`,
  filename: `${id}.jpg`,
  kind: 'shop',
  contentType: 'image/jpeg',
  bytes: 1000,
  uploadedAt: null,
});

function harness(atOnce = 3) {
  const open = new Map<string, (answer: UploadAnswer) => void>();
  const sentWith: { filename: string; replace?: string | null; fix?: string | null }[] = [];
  let settles = 0;
  let latest: UploadItem[] = [];
  const engine = new UploadEngine(
    (_file, target) =>
      new Promise<UploadAnswer>(resolve => {
        sentWith.push({ filename: target.filename, replace: target.replace, fix: target.fix });
        open.set(target.filename, resolve);
      }),
    items => {
      latest = items;
    },
    () => {
      settles += 1;
    },
    atOnce,
    async () => {},
  );
  const answer = async (filename: string, reply: UploadAnswer) => {
    open.get(filename)!(reply);
    open.delete(filename);
    // Let the engine's continuation run.
    await new Promise(resolve => setImmediate(resolve));
  };
  return { engine, open, sentWith, answer, settles: () => settles, latest: () => latest };
}

const blob = () => new Blob(['x'], { type: 'image/jpeg' });

test('no more than three go at once, and the next starts as one finishes', async () => {
  const h = harness();
  const batch = ['a', 'b', 'c', 'd', 'e'].map(id => item(id));
  h.engine.add(batch, new Map(batch.map(row => [row.id, blob()])));

  assert.equal(h.open.size, 3);
  assert.deepEqual(h.latest().map(row => row.status), ['uploading', 'uploading', 'uploading', 'queued', 'queued']);

  await h.answer('a.jpg', { ok: true, asset: asset('a') });
  assert.equal(h.open.size, 3);
  assert.equal(h.latest()[0].status, 'done');
  assert.equal(h.latest()[3].status, 'uploading');
});

test('a dropped connection is tried again; a refusal is not', async () => {
  const h = harness(1);
  const batch = [item('a'), item('b')];
  h.engine.add(batch, new Map(batch.map(row => [row.id, blob()])));

  await h.answer('a.jpg', { ok: false, status: 0, code: 'NETWORK', error: 'The connection dropped.' });
  // `a` went back on the queue behind `b`.
  assert.equal(h.latest()[0].status, 'queued');
  assert.equal(h.latest()[0].attempts, 1);
  await h.answer('b.jpg', { ok: false, status: 400, code: 'VALIDATION_FAILED', error: 'Not really a JPEG.' });
  assert.equal(h.latest()[1].status, 'failed');
  assert.equal(h.latest()[1].message, 'Not really a JPEG.');
  await h.answer('a.jpg', { ok: true, asset: asset('a') });
  assert.equal(h.latest()[0].status, 'done');
  assert.equal(h.settles(), 1);
});

test('a name taken in the meantime is skipped with the image that holds it, and can then replace it', async () => {
  const h = harness();
  const batch = [item('mat')];
  h.engine.add(batch, new Map([['mat', blob()]]));

  await h.answer('mat.jpg', {
    ok: false,
    status: 409,
    code: 'MEDIA_NAME_TAKEN',
    error: 'An image called mat.jpg is already in the library.',
    existing: asset('med_1'),
  });
  assert.equal(h.latest()[0].status, 'skipped');
  assert.equal(h.latest()[0].existing?.id, 'med_1');

  h.engine.replace('mat');
  assert.equal(h.sentWith.at(-1)?.replace, 'med_1');
  await h.answer('mat.jpg', { ok: true, asset: { ...asset('med_1'), replaced: true } });
  assert.equal(h.latest()[0].status, 'done');
  assert.equal(h.latest()[0].replaced, true);
});

test('stopping leaves what is going alone and skips the rest', async () => {
  const h = harness(1);
  const batch = [item('a'), item('b'), item('c')];
  h.engine.add(batch, new Map(batch.map(row => [row.id, blob()])));

  h.engine.stopWaiting();
  assert.deepEqual(h.latest().map(row => row.status), ['uploading', 'skipped', 'skipped']);
  await h.answer('a.jpg', { ok: true, asset: asset('a') });
  assert.equal(h.open.size, 0);
  assert.deepEqual(h.engine.clearFinished().map(row => row.id), ['a', 'b', 'c']);
  assert.equal(h.latest().length, 0);
});

test('a file to be redrawn is sent with its fix, so the sender redraws it on the way', async () => {
  const h = harness();
  h.engine.add([item('wide', { fix: 'fit', filename: 'wide.jpg', note: 'Made square' })], new Map([['wide', blob()]]));
  assert.equal(h.sentWith[0].fix, 'fit');
  await h.answer('wide.jpg', { ok: true, asset: asset('wide') });
  assert.equal(h.latest()[0].message, 'Made square');
});
