import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTarget } from '../public/targets.js';

const pick = (t) => t && { platform: t.platform, handle: t.handle };

test('profile links on each platform', () => {
  assert.deepEqual(pick(parseTarget('https://www.instagram.com/davido/')), { platform: 'instagram', handle: 'davido' });
  assert.deepEqual(pick(parseTarget('instagram.com/wizkidayo?igsh=abc123')), { platform: 'instagram', handle: 'wizkidayo' });
  assert.deepEqual(pick(parseTarget('https://www.tiktok.com/@khaby.lame?lang=en')), { platform: 'tiktok', handle: 'khaby.lame' });
  assert.deepEqual(pick(parseTarget('https://x.com/NASA/status/123')), { platform: 'x', handle: 'NASA' });
  assert.deepEqual(pick(parseTarget('twitter.com/burnaboy')), { platform: 'x', handle: 'burnaboy' });
  assert.deepEqual(pick(parseTarget('https://github.com/torvalds/linux')), { platform: 'github', handle: 'torvalds' });
  assert.deepEqual(pick(parseTarget('github.com/orgs/vercel')), { platform: 'github', handle: 'vercel' });
});

test('any other website is a web target', () => {
  const t = parseTarget('https://Example.com/about#team');
  assert.deepEqual(pick(t), { platform: 'web', handle: 'example.com' });
  assert.equal(t.url, 'https://example.com/about');
  assert.equal(parseTarget('mysite.ng').url, 'https://mysite.ng/');
});

test('bare handles use the chosen platform, GitHub when none is chosen', () => {
  assert.deepEqual(pick(parseTarget('@davido', 'instagram')), { platform: 'instagram', handle: 'davido' });
  assert.deepEqual(pick(parseTarget('khaby.lame', 'tiktok')), { platform: 'tiktok', handle: 'khaby.lame' });
  assert.deepEqual(pick(parseTarget('torvalds')), { platform: 'github', handle: 'torvalds' });
  assert.deepEqual(pick(parseTarget('@torvalds', 'nonsense')), { platform: 'github', handle: 'torvalds' });
});

test('keys are stable, case-insensitive and filename-safe', () => {
  assert.equal(parseTarget('github.com/Torvalds').key, 'torvalds');
  assert.equal(parseTarget('instagram.com/Davido').key, 'instagram--davido');
  assert.equal(parseTarget('https://x.com/NASA').key, 'x--nasa');
  assert.equal(parseTarget('https://example.com/a/b').key, 'web--example.com');
});

test('rejects posts, app pages, odd schemes and junk', () => {
  for (const bad of [
    'https://www.instagram.com/p/ABC123/', 'https://www.instagram.com/reel/XYZ/', 'https://www.instagram.com/',
    'https://www.tiktok.com/khaby', 'https://www.tiktok.com/', 'https://x.com/home', 'https://x.com/i/flow/login',
    'ftp://example.com', 'javascript:alert(1)', 'not a link at all', '', 'http://localhost:8080', 'https://github.com/settings',
    'bad name!', '@a b',
  ]) {
    assert.equal(parseTarget(bad, 'instagram'), null, bad);
  }
});
