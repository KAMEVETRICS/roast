import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTarget } from '../public/targets.js';
import { newId } from './store.js';
import { AWAKE_PATH, createKeepAwake } from './keep-awake.js';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
};
const MAX_BODY = 10 * 1024;
const KEEP_FINISHED_MS = 10 * 60 * 1000;

const NOT_A_LINK = 'Is this a link? Bring correct one.';
const NOBODY = 'I knocked, nobody answered.';
const BROKE = 'Uncle’s car broke down on the way. Try again small time.';
const BUSY = 'Uncle is visiting other people right now. Come back small time.';
const FORGOT = 'This roast has expired. Or uncle forgot.';

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error('body too large'), { status: 413 });
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

async function serveFile(res, name) {
  if (!/^[a-z0-9-]+\.(html|css|js|svg|webp|png)$/.test(name)) return send(res, 404, { error: 'not found' });
  try {
    const data = await readFile(join(PUBLIC, name));
    send(res, 200, data, TYPES[name.slice(name.lastIndexOf('.'))]);
  } catch (err) {
    if (err.code === 'ENOENT') return send(res, 404, { error: 'not found' });
    throw err;
  }
}

export function createServer({ roast, store, maxConcurrent = 2, recentMs = 10 * 60 * 1000, now = Date.now, keepAwake = createKeepAwake() }) {
  const jobs = new Map();
  const running = new Map();
  const recent = new Map();

  const finish = (id, status) => {
    jobs.set(id, { status });
    setTimeout(() => jobs.delete(id), KEEP_FINISHED_MS).unref?.();
  };

  function start(target) {
    const hit = recent.get(target.key);
    if (hit && now() - hit.at < recentMs) return { id: hit.id };
    if (running.has(target.key)) return { id: running.get(target.key) };
    if (running.size >= maxConcurrent) return { busy: true };
    const id = newId();
    jobs.set(id, { status: 'pending' });
    running.set(target.key, id);
    const held = keepAwake.hold();
    held
      .then(() => roast(target, id))
      .then((result) => {
        if (result?.status === 'ok') {
          jobs.delete(id);
          recent.set(target.key, { id, at: now() });
        } else {
          finish(id, 'not_found');
        }
      })
      .catch((err) => {
        console.error(`roast ${target.platform} ${target.handle} failed:`, err);
        finish(id, 'error');
      })
      .finally(async () => {
        running.delete(target.key);
        (await held)();
      });
    return { id, held };
  }

  return http.createServer(async (req, res) => {
    let pathname = '(unparseable)';
    try {
      try {
        ({ pathname } = new URL(req.url, 'http://x'));
      } catch {
        return send(res, 400, { error: 'bad request' });
      }
      if (req.method === 'POST' && pathname === '/api/roast') {
        let body;
        try { body = await readBody(req); } catch (err) {
          return send(res, err.status ?? 400, { error: NOT_A_LINK });
        }
        const target = parseTarget(body?.url, body?.platform);
        if (!target) return send(res, 400, { error: NOT_A_LINK });
        const started = start(target);
        if (started.busy) return send(res, 503, { error: BUSY });
        await started.held;
        return send(res, 202, { id: started.id });
      }
      if (req.method === 'GET') {
        const m = pathname.match(/^\/api\/roast\/([^/]+)$/);
        if (m) {
          const job = jobs.get(m[1]);
          if (job?.status === 'pending') return send(res, 202, { status: 'pending' });
          if (job?.status === 'not_found') return send(res, 404, { error: NOBODY });
          if (job?.status === 'error') return send(res, 500, { error: BROKE });
          const r = await store.getRoast(m[1]);
          return r ? send(res, 200, r) : send(res, 404, { error: FORGOT });
        }
        if (pathname === '/' || /^\/r\/[a-z0-9]{10}$/.test(pathname)) return serveFile(res, 'index.html');
        if (pathname.startsWith('/public/')) return serveFile(res, pathname.slice('/public/'.length));
        if (pathname === AWAKE_PATH && keepAwake.handle(req, res)) return;
        if (pathname === '/healthz') return send(res, 200, { ok: true });
      }
      send(res, 404, { error: 'not found' });
    } catch (err) {
      console.error(`${req.method} ${pathname} failed:`, err);
      if (!res.headersSent) send(res, 500, { error: BROKE });
      else res.end();
    }
  });
}
