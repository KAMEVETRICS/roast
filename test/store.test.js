import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore, newId } from '../src/store.js';

const fresh = async () => createStore(await mkdtemp(join(tmpdir(), 'uncle-store-')));

test('visits round-trip and logins are case-insensitive', async () => {
  const s = await fresh();
  const visit = { date: '2026-11-28T00:00:00Z', grudgeRepo: 'app', complaints: ['no README in app'] };
  await s.saveVisit('Ada', visit);
  assert.deepEqual(await s.getVisit('ada'), visit);
  assert.equal(await s.getVisit('nobody'), null);
});

test('roasts round-trip with a 10-char id', async () => {
  const s = await fresh();
  const roast = { login: 'ada', lines: ['hm'], facts: {}, createdAt: '2026-11-28T00:00:00Z' };
  const id = await s.saveRoast(roast);
  assert.match(id, /^[a-z0-9]{10}$/);
  assert.deepEqual(await s.getRoast(id), roast);
  assert.equal(await s.getRoast('aaaaaaaaaa'), null);
});

test('rejects path-traversal ids and logins', async () => {
  const s = await fresh();
  assert.equal(await s.getRoast('../../etc/passwd'), null);
  assert.equal(await s.getVisit('../x'), null);
});

test('a roast can be saved under an id chosen in advance', async () => {
  const s = await fresh();
  const id = newId();
  assert.match(id, /^[a-z0-9]{10}$/);
  assert.equal(await s.saveRoast({ lines: ['a'] }, id), id);
  assert.deepEqual(await s.getRoast(id), { lines: ['a'] });
});

test('visits are kept per platform', async () => {
  const s = await fresh();
  const v = { date: '2026-11-28T00:00:00Z', grudgeRepo: null, complaints: ['bio'] };
  await s.saveVisit('instagram--Ada.O', v);
  await s.saveVisit('web--example.com', v);
  assert.deepEqual(await s.getVisit('INSTAGRAM--ada.o'), v);
  assert.deepEqual(await s.getVisit('web--example.com'), v);
  assert.equal(await s.getVisit('instagram--ada/../x'), null);
});
