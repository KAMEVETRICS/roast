import { spawn } from 'node:child_process';

const DEFAULT_BASE = 'https://api.sprites.dev/v1/gateway';

function gatewayUrl(env, provider, conn, path) {
  if (!conn) throw new Error(`missing connection id for ${provider} (set its *_CONN variable, see the README)`);
  return `${env.GATEWAY_BASE ?? DEFAULT_BASE}/${provider}/${conn}/${path}`;
}

const timeout = (env) => AbortSignal.timeout(Number(env.HTTP_TIMEOUT_MS ?? 45000));

function extraHeaders(env) {
  return env.GATEWAY_AUTH ? { Authorization: env.GATEWAY_AUTH } : {};
}

async function failIfBad(res, what) {
  if (res.ok) return;
  const body = (await res.text()).slice(0, 300);
  throw new Error(`${what} failed: HTTP ${res.status} ${body}`);
}

export function githubClient(fetchImpl, env) {
  const get = async (path) => {
    const res = await fetchImpl(gatewayUrl(env, 'github', env.GITHUB_CONN, path), {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'github-uncle', ...extraHeaders(env) },
      signal: timeout(env),
    });
    if (res.status === 404) return null;
    await failIfBad(res, `GitHub ${path}`);
    return res.json();
  };
  return {
    user: (login) => get(`users/${encodeURIComponent(login)}`),
    repos: async (login) => (await get(`users/${encodeURIComponent(login)}/repos?per_page=100&sort=pushed`)) ?? [],
  };
}

const APIFY_DONE = new Set(['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT']);

export function apifyClient(fetchImpl, env) {
  const call = async (path, init = {}) => {
    const res = await fetchImpl(gatewayUrl(env, 'apify', env.APIFY_CONN, path), {
      ...init,
      headers: { 'Content-Type': 'application/json', ...extraHeaders(env) },
      signal: timeout(env),
    });
    await failIfBad(res, `Apify ${path.split('?')[0]}`);
    return res.json();
  };
  return {
    async run(actor, input, { limit = 30, maxMs = Number(env.APIFY_MAX_MS ?? 120000) } = {}) {
      const started = Date.now();
      let { data: run } = await call(`v2/actors/${actor}/runs?waitForFinish=30`, { method: 'POST', body: JSON.stringify(input) });
      while (!APIFY_DONE.has(run.status)) {
        if (Date.now() - started > maxMs) throw new Error(`Apify ${actor} still ${run.status} after ${maxMs} ms`);
        ({ data: run } = await call(`v2/actor-runs/${run.id}?waitForFinish=30`));
      }
      if (run.status !== 'SUCCEEDED') throw new Error(`Apify ${actor} run ${run.status}`);
      return call(`v2/datasets/${run.defaultDatasetId}/items?clean=true&limit=${limit}`);
    },
  };
}

export function firecrawlClient(fetchImpl, env) {
  return {
    async scrape(url) {
      const res = await fetchImpl(gatewayUrl(env, 'firecrawl', env.FIRECRAWL_CONN, 'v2/scrape'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...extraHeaders(env) },
        body: JSON.stringify({ url, formats: ['markdown'], onlyMainContent: true }),
        signal: timeout(env),
      });
      await failIfBad(res, 'Firecrawl scrape');
      const body = await res.json();
      if (!body.success) throw new Error(`Firecrawl scrape failed: ${String(body.error).slice(0, 200)}`);
      return body.data;
    },
  };
}

export function llmClient(fetchImpl, env) {
  const provider = env.LLM_PROVIDER;
  const post = async (path, body, headers = {}) => {
    const res = await fetchImpl(gatewayUrl(env, provider, env.LLM_CONN, path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers, ...extraHeaders(env) },
      body: JSON.stringify(body),
      signal: timeout(env),
    });
    await failIfBad(res, `${provider} LLM call`);
    return res.json();
  };
  if (provider === 'anthropic') {
    return async (system, user) => {
      const data = await post('v1/messages', { model: env.LLM_MODEL, max_tokens: 1500, temperature: 1, system, messages: [{ role: 'user', content: user }] },
        { 'anthropic-version': '2023-06-01' });
      return data.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
    };
  }
  if (provider === 'openrouter') {
    return async (system, user) => {
      const data = await post('v1/chat/completions', { model: env.LLM_MODEL, max_tokens: 8000, temperature: 1.1, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] });
      return data.choices[0].message.content;
    };
  }
  throw new Error(`LLM_PROVIDER must be "anthropic" or "openrouter", got ${JSON.stringify(provider)}`);
}

export function cloneRepo(cloneUrl, destDir, { timeoutMs = 20000 } = {}) {
  return new Promise((resolve) => {
    const git = spawn('git', ['clone', '--quiet', '--depth', '100', '--single-branch', '--no-tags', cloneUrl, destDir], {
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    let stderr = '';
    let settled = false;
    const finish = (ok) => { if (!settled) { settled = true; clearTimeout(timer); resolve(ok); } };
    git.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => { git.kill('SIGKILL'); console.warn(`clone timed out: ${cloneUrl}`); finish(false); }, timeoutMs);
    git.on('error', (err) => { console.warn(`clone failed to start: ${err.message}`); finish(false); });
    git.on('close', (code) => {
      if (code !== 0 && !settled) console.warn(`clone failed (${code}): ${cloneUrl} ${stderr.trim().slice(0, 200)}`);
      finish(code === 0);
    });
  });
}
