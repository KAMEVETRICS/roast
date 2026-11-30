import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createKeepAwake } from '../src/keep-awake.js';
import { createServer } from '../src/app.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function until(check, what) {
  for (let i = 0; i < 300; i++) {
    if (check()) return;
    await sleep(10);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function listen(t, handler) {
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); return new Promise((r) => server.close(r)); });
  return `http://127.0.0.1:${server.address().port}`;
}

test('hold keeps one request open to our own URL until it is released', async (t) => {
  let keepAwake;
  let open = 0;
  const base = await listen(t, (req, res) => {
    open++;
    res.on('close', () => { open--; });
    if (!keepAwake.handle(req, res)) { res.writeHead(404); res.end(); }
  });
  keepAwake = createKeepAwake({ publicUrl: base, lingerMs: 0 });
  const release = await keepAwake.hold();
  assert.equal(open, 1);
  await sleep(100);
  assert.equal(open, 1);
  release();
  await until(() => open === 0, 'the held request to close');
});

test('a dropped hold is opened again while it is still needed', async (t) => {
  let keepAwake;
  let seen = 0;
  const base = await listen(t, (req, res) => {
    seen++;
    if (!keepAwake.handle(req, res)) return res.end();
    if (seen === 1) setTimeout(() => res.destroy(), 30);
  });
  keepAwake = createKeepAwake({ publicUrl: base, lingerMs: 0, retryMs: 10, warn: () => {} });
  const release = await keepAwake.hold();
  t.after(release);
  await until(() => seen >= 2, 'a second request');
});

test('strangers cannot hold the Sprite awake', async (t) => {
  let keepAwake;
  const base = await listen(t, (req, res) => {
    if (!keepAwake.handle(req, res)) { res.writeHead(404); res.end(); }
  });
  keepAwake = createKeepAwake({ publicUrl: base });
  assert.equal((await fetch(`${base}/api/awake`)).status, 404);
  assert.equal((await fetch(`${base}/api/awake`, { headers: { 'x-awake': 'guess' } })).status, 404);
});

test('without a public URL, or when it cannot be reached, work goes on anyway', async () => {
  const off = createKeepAwake({ fetchImpl: () => { throw new Error('should not be called'); } });
  (await off.hold())();
  const broken = createKeepAwake({
    publicUrl: 'http://127.0.0.1:9', readyMs: 50, retryMs: 10, lingerMs: 0, warn: () => {},
    fetchImpl: async () => { throw new Error('unreachable'); },
  });
  const started = Date.now();
  (await broken.hold())();
  assert.ok(Date.now() - started < 1000);
});

async function startApp(t, deps) {
  const server = createServer(deps);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); return new Promise((r) => server.close(r)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    post: (url) => fetch(`${base}/api/roast`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) }),
  };
}

for (const outcome of ['ok', 'not_found', 'throws']) {
  test(`the Sprite is held awake before a roast starts and let go after it (${outcome})`, async (t) => {
    const events = [];
    const keepAwake = {
      handle: () => false,
      hold: async () => { await sleep(30); events.push('held'); return () => events.push('released'); },
    };
    const app = await startApp(t, {
      keepAwake,
      store: { getRoast: async () => null },
      roast: async () => {
        events.push('roasting');
        await sleep(20);
        events.push('roasted');
        if (outcome === 'throws') throw new Error('boom');
        return { status: outcome };
      },
    });
    const res = await app.post('https://github.com/ada');
    assert.equal(res.status, 202);
    assert.equal(events[0], 'held');
    await until(() => events.includes('released'), 'release');
    assert.deepEqual(events, ['held', 'roasting', 'roasted', 'released']);
  });
}

test('the app answers its own keep-awake requests on /api/awake', async (t) => {
  const seen = [];
  const app = await startApp(t, {
    keepAwake: {
      hold: async () => () => {},
      handle: (req, res) => { seen.push(req.headers['x-awake']); if (req.headers['x-awake'] !== 'yes') return false; res.end('held'); return true; },
    },
    store: { getRoast: async () => null },
    roast: async () => ({ status: 'ok' }),
  });
  const good = await fetch(`${app.base}/api/awake`, { headers: { 'x-awake': 'yes' } });
  assert.equal(await good.text(), 'held');
  assert.equal((await fetch(`${app.base}/api/awake`)).status, 404);
  assert.deepEqual(seen, ['yes', undefined]);
});
