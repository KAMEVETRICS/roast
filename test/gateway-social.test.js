import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apifyClient, firecrawlClient } from '../src/gateway.js';

const GW = 'https://api.sprites.dev/v1/gateway';

function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url, method: init.method ?? 'GET', body: init.body && JSON.parse(init.body) });
    const route = routes.find(([prefix]) => url.startsWith(prefix));
    if (!route) throw new Error(`unexpected fetch ${url}`);
    const [, status, body] = typeof route[1] === 'function' ? route[1]() : route;
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { impl, calls };
}

test('apify: starts the actor, waits for it to finish, returns the dataset items', async () => {
  let polls = 0;
  const { impl, calls } = fakeFetch([
    [`${GW}/apify/c1/v2/actors/apify~instagram-profile-scraper/runs`, 201, { data: { id: 'r1', status: 'RUNNING', defaultDatasetId: 'd1' } }],
    [`${GW}/apify/c1/v2/actor-runs/r1`, () => [`${GW}/apify/c1/v2/actor-runs/r1`, 200,
      { data: { id: 'r1', status: ++polls < 2 ? 'RUNNING' : 'SUCCEEDED', defaultDatasetId: 'd1' } }]],
    [`${GW}/apify/c1/v2/datasets/d1/items`, 200, [{ username: 'ada' }]],
  ]);
  const apify = apifyClient(impl, { APIFY_CONN: 'c1' });
  const items = await apify.run('apify~instagram-profile-scraper', { usernames: ['ada'] });
  assert.deepEqual(items, [{ username: 'ada' }]);
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].url, `${GW}/apify/c1/v2/actors/apify~instagram-profile-scraper/runs?waitForFinish=30`);
  assert.deepEqual(calls[0].body, { usernames: ['ada'] });
  assert.equal(calls[1].url, `${GW}/apify/c1/v2/actor-runs/r1?waitForFinish=30`);
  assert.equal(calls.at(-1).url, `${GW}/apify/c1/v2/datasets/d1/items?clean=true&limit=30`);
});

test('apify: a failed run is an error, not an empty result', async () => {
  const { impl } = fakeFetch([
    [`${GW}/apify/c1/v2/actors/x~y/runs`, 201, { data: { id: 'r2', status: 'FAILED', defaultDatasetId: 'd2' } }],
  ]);
  await assert.rejects(apifyClient(impl, { APIFY_CONN: 'c1' }).run('x~y', {}), /FAILED/);
});

test('firecrawl: scrapes a page as markdown through the gateway', async () => {
  const { impl, calls } = fakeFetch([
    [`${GW}/firecrawl/c2/v2/scrape`, 200, { success: true, data: { markdown: '# hi', metadata: { statusCode: 200 } } }],
  ]);
  const page = await firecrawlClient(impl, { FIRECRAWL_CONN: 'c2' }).scrape('https://example.com/');
  assert.deepEqual(page, { markdown: '# hi', metadata: { statusCode: 200 } });
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(calls[0].body, { url: 'https://example.com/', formats: ['markdown'], onlyMainContent: true });
});

test('firecrawl: out of credits is an error', async () => {
  const { impl } = fakeFetch([[`${GW}/firecrawl/c2/v2/scrape`, 402, { success: false, error: 'Insufficient credits' }]]);
  await assert.rejects(firecrawlClient(impl, { FIRECRAWL_CONN: 'c2' }).scrape('https://example.com/'), /402/);
});
