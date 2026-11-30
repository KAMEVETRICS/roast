import { randomUUID } from 'node:crypto';

export const AWAKE_PATH = '/api/awake';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createKeepAwake({
  publicUrl, fetchImpl = fetch, beatMs = 5000, readyMs = 3000, retryMs = 500, lingerMs = 5000, warn = console.warn,
} = {}) {
  const token = randomUUID();

  function handle(req, res) {
    if (!publicUrl || req.headers['x-awake'] !== token) return false;
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
    res.write('.');
    const beat = setInterval(() => res.write('.'), beatMs);
    res.on('close', () => clearInterval(beat));
    return true;
  }

  async function keepOpen(signal, onOpen) {
    let warned = false;
    while (!signal.aborted) {
      try {
        const res = await fetchImpl(`${publicUrl}${AWAKE_PATH}`, { headers: { 'x-awake': token }, signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        onOpen();
        for await (const beat of res.body) if (signal.aborted) break;
      } catch (err) {
        if (signal.aborted) return;
        if (!warned) warn(`keep-awake request failed, retrying: ${err.message}`);
        warned = true;
      }
      if (!signal.aborted) await sleep(retryMs);
    }
  }

  async function hold() {
    if (!publicUrl) return () => {};
    const stop = new AbortController();
    let giveUp;
    await new Promise((ready) => {
      giveUp = setTimeout(ready, readyMs);
      keepOpen(stop.signal, ready);
    });
    clearTimeout(giveUp);
    return () => {
      if (lingerMs > 0) setTimeout(() => stop.abort(), lingerMs).unref();
      else stop.abort();
    };
  }

  return { handle, hold };
}
