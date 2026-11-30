import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../src/store.js';
import { roast, makeSources } from '../src/roast.js';
import { parseTarget } from '../public/targets.js';
import { cloneRepo, githubClient, llmClient } from '../src/gateway.js';
import { makeRepo } from './helpers.js';

const now = new Date('2026-11-28T12:00:00Z');
const gh = (h) => parseTarget(h, 'github');
const profile = { login: 'ada', name: 'Ada', created_at: '2020-01-01T00:00:00Z', followers: 1, following: 2, public_repos: 0 };
const repo = (name, o = {}) => ({ name, fork: false, size: 100, forks_count: 0, stargazers_count: 0, language: 'JavaScript',
  pushed_at: '2026-10-01T00:00:00Z', clone_url: `https://github.com/ada/${name}.git`, ...o });

async function setup({ user = profile, repos = [], cloneOk = true, llmReply } = {}) {
  const cloned = [];
  const llmCalls = [];
  const fixture = await makeRepo({ 'README.md': '# x', 'a.js': '// TODO' });
  const github = { user: async () => user, repos: async () => repos };
  const clone = async (url, dest) => { cloned.push(url); if (!cloneOk) return false; await cloneRepo(fixture, dest); return true; };
  const deps = {
    sources: makeSources({ github, cloneRepo: clone }),
    llm: async (system, userMsg) => { llmCalls.push(userMsg); return llmReply ?? JSON.stringify({ lines: ['Ehn.'], grudgeRepo: 'app', complaints: ['no tests in app'] }); },
    store: createStore(await mkdtemp(join(tmpdir(), 'uncle-roast-'))),
    now,
  };
  return { deps, cloned, llmCalls };
}

test('unknown user is not_found and nothing is cloned', async () => {
  const { deps, cloned } = await setup({ user: null });
  assert.deepEqual(await roast(gh('ghost'), deps), { status: 'not_found' });
  assert.equal(cloned.length, 0);
});

test('zero-repo user still gets roasted without cloning', async () => {
  const { deps, cloned } = await setup();
  const r = await roast(gh('ada'), deps);
  assert.equal(r.status, 'ok');
  assert.equal(cloned.length, 0);
  assert.deepEqual((await deps.store.getRoast(r.id)).lines, ['Ehn.']);
});

test('skips forks, huge and empty repos and clones at most 3', async () => {
  const repos = [repo('huge', { size: 60000 }), repo('fork', { fork: true }), repo('empty', { size: 0 }),
    repo('a', { stargazers_count: 9 }), repo('b'), repo('c'), repo('d', { stargazers_count: 5 })];
  const { deps, cloned } = await setup({ repos });
  const r = await roast(gh('ada'), deps);
  assert.equal(r.status, 'ok');
  assert.deepEqual(cloned.map((u) => u.split('/').pop()).sort(), ['a.git', 'b.git', 'd.git']);
  assert.deepEqual((await deps.store.getRoast(r.id)).facts.inspected.sort(), ['a', 'b', 'd']);
});

test('a failed clone still produces a roast without that repo', async () => {
  const { deps } = await setup({ repos: [repo('app')], cloneOk: false });
  const r = await roast(gh('ada'), deps);
  assert.equal(r.status, 'ok');
  assert.deepEqual((await deps.store.getRoast(r.id)).facts.inspected, []);
});

test('second visit passes the first visit\'s complaints to the uncle', async () => {
  const { deps, llmCalls } = await setup({ repos: [repo('app')] });
  await roast(gh('ada'), deps);
  await roast(gh('ada'), deps);
  assert.doesNotMatch(llmCalls[0], /no tests in app/);
  assert.match(llmCalls[1], /no tests in app/);
});

test('a social profile goes through its own source and is remembered under its own key', async () => {
  const { deps } = await setup();
  deps.sources = { instagram: async (t) => ({ platform: 'instagram', handle: t.handle, followers: 3 }) };
  const r = await roast(parseTarget('instagram.com/Ada'), { ...deps, id: 'abcdefghij' });
  assert.deepEqual(r, { status: 'ok', id: 'abcdefghij' });
  const saved = await deps.store.getRoast('abcdefghij');
  assert.equal(saved.platform, 'instagram');
  assert.equal(saved.handle, 'Ada');
  assert.equal(saved.facts.followers, 3);
  assert.ok(await deps.store.getVisit('instagram--ada'));
  assert.equal(await deps.store.getVisit('ada'), null);
});

test('a source that finds nothing is not_found', async () => {
  const { deps } = await setup();
  deps.sources = { tiktok: async () => null };
  assert.deepEqual(await roast(parseTarget('https://www.tiktok.com/@ghost'), deps), { status: 'not_found' });
});

test('social sources ask the right scraper for the right profile', async () => {
  const runs = [];
  const scrapes = [];
  const author = { name: 'ada', fans: 1, following: 2 };
  const apify = {
    run: async (actor, input) => {
      runs.push({ actor, input });
      if (actor.includes('instagram')) return [{ username: 'ada', followersCount: 1, followsCount: 2, latestPosts: [] }];
      if (actor.includes('tiktok')) return [{ text: 'hi', playCount: 5, authorMeta: author }];
      return [{ type: 'tweet', text: 'gm', likeCount: 1, author: { userName: 'ada', followers: 1, following: 2 } }];
    },
  };
  const firecrawl = { scrape: async (url) => { scrapes.push(url); return { markdown: '# Hi', metadata: { title: 'Hi', statusCode: 200 } }; } };
  const sources = makeSources({ apify, firecrawl });
  assert.equal((await sources.instagram(parseTarget('instagram.com/ada'), now)).platform, 'instagram');
  assert.equal((await sources.tiktok(parseTarget('tiktok.com/@ada'), now)).platform, 'tiktok');
  assert.equal((await sources.x(parseTarget('x.com/ada'), now)).platform, 'x');
  assert.equal((await sources.web(parseTarget('https://example.com/'), now)).title, 'Hi');
  assert.deepEqual(runs.map((x) => x.actor), ['apify~instagram-profile-scraper', 'clockworks~tiktok-scraper', 'apidojo~tweet-scraper']);
  assert.deepEqual(runs[0].input, { usernames: ['ada'] });
  assert.deepEqual(runs[1].input.profiles, ['ada']);
  assert.deepEqual(runs[2].input.twitterHandles, ['ada']);
  assert.deepEqual(scrapes, ['https://example.com/']);
});

test('cloneRepo clones a real repo and returns false for a bad one', async () => {
  const src = await makeRepo({ 'x.txt': 'x' });
  const dest = join(await mkdtemp(join(tmpdir(), 'uncle-clone-')), 'r');
  assert.equal(await cloneRepo(src, dest), true);
  assert.ok((await readdir(dest)).includes('x.txt'));
  assert.equal(await cloneRepo(join(tmpdir(), 'does-not-exist-xyz'), join(dest, 'nope')), false);
});

test('githubClient goes through the gateway and maps 404 to null', async () => {
  const urls = [];
  const fetchImpl = async (url) => { urls.push(url); return url.includes('ghost') ? new Response('{}', { status: 404 }) : Response.json({ login: 'ada' }); };
  const gh = githubClient(fetchImpl, { GITHUB_CONN: 'c1' });
  assert.deepEqual(await gh.user('ada'), { login: 'ada' });
  assert.equal(await gh.user('ghost'), null);
  await gh.repos('ada');
  assert.equal(urls[0], 'https://api.sprites.dev/v1/gateway/github/c1/users/ada');
  assert.equal(urls[2], 'https://api.sprites.dev/v1/gateway/github/c1/users/ada/repos?per_page=100&sort=pushed');
});

test('llmClient speaks Anthropic and OpenRouter through the gateway', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return url.includes('anthropic') ? Response.json({ content: [{ type: 'text', text: 'hi-a' }] })
      : Response.json({ choices: [{ message: { content: 'hi-o' } }] });
  };
  const a = llmClient(fetchImpl, { LLM_PROVIDER: 'anthropic', LLM_CONN: 'c2', LLM_MODEL: 'm' });
  assert.equal(await a('sys', 'usr'), 'hi-a');
  assert.equal(calls[0].url, 'https://api.sprites.dev/v1/gateway/anthropic/c2/v1/messages');
  assert.equal(calls[0].body.system, 'sys');
  const o = llmClient(fetchImpl, { LLM_PROVIDER: 'openrouter', LLM_CONN: 'c3', LLM_MODEL: 'm' });
  assert.equal(await o('sys', 'usr'), 'hi-o');
  assert.equal(calls[1].url, 'https://api.sprites.dev/v1/gateway/openrouter/c3/v1/chat/completions');
  assert.equal(calls[1].body.messages[0].role, 'system');
});

test('OpenRouter requests cap the reply, with room for the model to think first', async () => {
  let body;
  const fetchImpl = async (url, init) => { body = JSON.parse(init.body); return Response.json({ choices: [{ message: { content: 'hi' } }] }); };
  await llmClient(fetchImpl, { LLM_PROVIDER: 'openrouter', LLM_CONN: 'c', LLM_MODEL: 'm' })('sys', 'usr');
  assert.equal(body.max_tokens, 8000);
});

test('each roast gets its own kind of uncle, and the visit remembers it for next time', async () => {
  const { deps, llmCalls } = await setup({ repos: [repo('app')] });
  const seen = [];
  deps.pickFlavor = ({ lastVisit }) => {
    seen.push(lastVisit);
    return { persona: { name: 'village chief', voice: 'You speak in proverbs.' },
      rival: { name: 'Tunde', who: 'your classmate Tunde, who just bought a Benz' },
      moves: ['Twist a Nigerian proverb to fit them.'], metaphors: [], opener: 'Open with a question.', closer: 'I have spoken.' };
  };
  const first = await roast(gh('ada'), deps);
  await roast(gh('ada'), deps);
  assert.match(llmCalls[0], /Tunde/);
  assert.equal(seen[0], null);
  assert.equal(seen[1].rival, 'Tunde');
  assert.equal(seen[1].persona, 'village chief');
  assert.equal((await deps.store.getRoast(first.id)).uncle, 'village chief');
});
