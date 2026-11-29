import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseTarget } from '../public/targets.js';
import { createStore } from '../src/store.js';
import { roast, makeSources } from '../src/roast.js';
import { githubClient, llmClient, apifyClient, firecrawlClient, cloneRepo } from '../src/gateway.js';
import { createFlavorPicker } from '../src/flavor.js';

const env = process.env;
const sources = makeSources({ github: githubClient(fetch, env), cloneRepo, apify: apifyClient(fetch, env), firecrawl: firecrawlClient(fetch, env) });
const llm = llmClient(fetch, env);
const store = createStore(await mkdtemp(join(tmpdir(), 'roast-live-')));
const pickFlavor = createFlavorPicker();

for (const link of process.argv.slice(2)) {
  const target = parseTarget(link);
  if (!target) { console.log(`\n### ${link}: not a link uncle can read`); continue; }
  const t0 = Date.now();
  try {
    const r = await roast(target, { sources, llm, store, pickFlavor });
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    if (r.status !== 'ok') { console.log(`\n### ${target.platform} ${target.handle}: ${r.status} (${secs}s)`); continue; }
    const saved = await store.getRoast(r.id);
    console.log(`\n### ${target.platform} ${target.handle}: ok in ${secs}s (uncle: ${saved.uncle})`);
    for (const line of saved.lines) console.log(`  - ${line}`);
  } catch (err) {
    console.log(`\n### ${target.platform} ${target.handle}: FAILED after ${((Date.now() - t0) / 1000).toFixed(1)}s: ${err.message}`);
  }
}
