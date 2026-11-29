import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../src/app.js';

async function start(roastImpl, opts = {}) {
  const calls = [];
  const saved = {};
  const server = createServer({
    roast: async (target, id) => { calls.push({ target, id }); return roastImpl(target, id, saved); },
    store: { getRoast: async (id) => saved[id] ?? null },
    ...opts,
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body) => fetch(`${base}/api/roast`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const get = (id) => fetch(`${base}/api/roast/${id}`);
  const settle = async (id) => {
    for (let i = 0; i < 200; i++) {
      const res = await get(id);
      if (res.status !== 202) return res;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error('roast still pending');
  };
  return { base, post, get, settle, calls, saved, server, close: () => new Promise((r) => server.close(r)) };
}

const ok = async (target, id, saved) => {
  saved[id] = { platform: target.platform, handle: target.handle, lines: ['hm'] };
  return { status: 'ok' };
};
function gate() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { promise, release };
}

test('a link uncle cannot read is 400 with uncle wording', async (t) => {
  const s = await start(ok); t.after(s.close);
  const res = await s.post({ url: 'https://www.instagram.com/p/ABC123/' });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'Is this a link? Bring correct one.' });
});

test('a roast starts at once and can be polled until it is ready', async (t) => {
  const g = gate();
  const s = await start(async (...a) => { await g.promise; return ok(...a); }); t.after(s.close);
  const res = await s.post({ url: 'https://github.com/ada' });
  assert.equal(res.status, 202);
  const { id } = await res.json();
  assert.match(id, /^[a-z0-9]{10}$/);
  assert.equal(s.calls[0].id, id);
  assert.equal(s.calls[0].target.platform, 'github');
  assert.equal(s.calls[0].target.handle, 'ada');
  const pending = await s.get(id);
  assert.equal(pending.status, 202);
  assert.deepEqual(await pending.json(), { status: 'pending' });
  g.release();
  const done = await s.settle(id);
  assert.equal(done.status, 200);
  assert.deepEqual((await done.json()).lines, ['hm']);
});

test('the chosen platform applies to bare handles', async (t) => {
  const s = await start(ok); t.after(s.close);
  assert.equal((await s.post({ url: '@davido', platform: 'instagram' })).status, 202);
  assert.equal(s.calls[0].target.platform, 'instagram');
  assert.equal(s.calls[0].target.key, 'instagram--davido');
});

test('an unknown profile polls to 404 with uncle wording', async (t) => {
  const s = await start(async () => ({ status: 'not_found' })); t.after(s.close);
  const { id } = await (await s.post({ url: 'github.com/ghost' })).json();
  const res = await s.settle(id);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'I knocked, nobody answered.' });
});

test('roast errors poll to 500 in uncle wording, not a stack trace', async (t) => {
  const s = await start(async () => { throw new Error('GitHub down'); }); t.after(s.close);
  const { id } = await (await s.post({ url: 'github.com/ada' })).json();
  const res = await s.settle(id);
  assert.equal(res.status, 500);
  assert.doesNotMatch((await res.json()).error, /GitHub down/);
});

test('requests for the same profile while it is roasting share one roast', async (t) => {
  const g = gate();
  const s = await start(async (...a) => { await g.promise; return ok(...a); }); t.after(s.close);
  const a = await (await s.post({ url: 'github.com/Ada' })).json();
  const b = await (await s.post({ url: '@ada' })).json();
  assert.equal(a.id, b.id);
  assert.equal(s.calls.length, 1);
  g.release();
  assert.equal((await s.settle(a.id)).status, 200);
});

test('roast lookup, page and share links', async (t) => {
  const s = await start(ok); t.after(s.close);
  s.saved.abcdefghij = { handle: 'ada', lines: ['hm'] };
  assert.equal((await s.get('nope')).status, 404);
  assert.deepEqual((await (await s.get('abcdefghij')).json()).lines, ['hm']);
  for (const path of ['/', '/r/abcdefghij']) {
    const res = await fetch(s.base + path);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
  }
  assert.equal((await fetch(`${s.base}/public/../package.json`)).status, 404);
});

test('home page carries the turkey-tear intro with a skip control', async (t) => {
  const s = await start(ok); t.after(s.close);
  const html = await (await fetch(s.base + '/')).text();
  assert.match(html, /id="intro"/);
  assert.match(html, /id="uncle-scene"/);
  assert.match(html, /id="hands-tpl"/);
  assert.ok(html.includes('src="/public/intro.js" type="module"'), 'intro script is a module');
  assert.match(html, /skip/i);
});

test('serves the painted turkey art as WebP images', async (t) => {
  const s = await start(ok); t.after(s.close);
  for (const name of ['turkey-body', 'drumstick', 'board', 'hand-l', 'hand-r', 'sleeve-l', 'sleeve-r']) {
    const res = await fetch(`${s.base}/public/${name}.webp`);
    assert.equal(res.status, 200, name);
    assert.equal(res.headers.get('content-type'), 'image/webp');
  }
});

test('the page script that recognises links is served too', async (t) => {
  const s = await start(ok); t.after(s.close);
  const res = await fetch(`${s.base}/public/targets.js`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /javascript/);
});

test('the page has uncle peeping through curtains, his camera and the flash', async (t) => {
  const s = await start(ok); t.after(s.close);
  const html = await (await fetch(s.base + '/')).text();
  assert.match(html, /id="peep"/);
  assert.match(html, /class="curtain curtain-l"/);
  assert.match(html, /class="curtain curtain-r"/);
  assert.match(html, /class="peeper"/);
  assert.match(html, /class="camera"/);
  assert.match(html, /id="flash"/);
});

test('the roast is shown as a book with turning pages and pages in flight', async (t) => {
  const s = await start(ok); t.after(s.close);
  const html = await (await fetch(s.base + '/')).text();
  assert.match(html, /id="book-area"/);
  assert.match(html, /id="book"/);
  assert.match(html, /id="flight"/);
  assert.match(html, /id="transcript"/);
  assert.match(html, /aria-label="Next page"/);
  assert.doesNotMatch(html, /id="message"/);
});
