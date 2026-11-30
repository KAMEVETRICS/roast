import { fileURLToPath } from 'node:url';
import { createServer } from './app.js';
import { createStore } from './store.js';
import { roast, makeSources } from './roast.js';
import { fakeSources } from './fake-sources.js';
import { createFlavorPicker } from './flavor.js';
import { createKeepAwake } from './keep-awake.js';
import { githubClient, llmClient, apifyClient, firecrawlClient, cloneRepo } from './gateway.js';

const env = process.env;
const store = createStore(env.DATA_DIR ?? fileURLToPath(new URL('../data', import.meta.url)));

let sources;
let llm;
if (env.UNCLE_FAKE === '1' || process.argv.includes('--fake')) {
  sources = fakeSources();
  llm = async () => { throw new Error('fake mode'); };
  console.log('UNCLE_FAKE=1: using canned profiles for every platform and the fallback roast');
} else {
  sources = makeSources({
    github: githubClient(fetch, env),
    cloneRepo,
    apify: apifyClient(fetch, env),
    firecrawl: firecrawlClient(fetch, env),
  });
  llm = llmClient(fetch, env);
}

const pickFlavor = createFlavorPicker();
const keepAwake = createKeepAwake({ publicUrl: env.PUBLIC_URL });
const server = createServer({ roast: (target, id) => roast(target, { sources, llm, store, id, pickFlavor }), store, keepAwake });
const port = Number(env.PORT ?? 8080);
server.listen(port, () => console.log(`Roast listening on :${port}`));
