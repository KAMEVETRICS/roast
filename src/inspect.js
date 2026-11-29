import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const SKIP_DIRS = new Set(['.git', 'node_modules', 'vendor', 'dist']);
const TEST_DIRS = new Set(['test', 'tests', '__tests__', 'spec']);
const LOCKFILES = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'poetry.lock', 'Cargo.lock', 'go.sum', 'Gemfile.lock']);
const MAX_TEXT_BYTES = 1024 * 1024;

async function* walk(dir, rel = '') {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(join(dir, entry.name), rel ? `${rel}/${entry.name}` : entry.name);
    } else if (entry.isFile()) {
      yield { abs: join(dir, entry.name), rel: rel ? `${rel}/${entry.name}` : entry.name, name: entry.name };
    }
  }
}

async function countTodos(path) {
  if ((await stat(path)).size > MAX_TEXT_BYTES) return 0;
  const buf = await readFile(path);
  if (buf.includes(0)) return 0;
  return (buf.toString('utf8').match(/\b(?:TODO|FIXME)\b/g) ?? []).length;
}

async function commitHours(dir) {
  const { stdout } = await run('git', ['-C', dir, 'log', '-n', '100', '--format=%aI']);
  return stdout.split('\n').filter(Boolean).map((iso) => Number(iso.slice(11, 13)));
}

export async function inspectRepo(dir, { maxFiles = 5000 } = {}) {
  const result = { hasReadme: false, hasTests: false, todoCount: 0, hasLockfile: false, fileCount: 0, commitHours: [] };
  for await (const f of walk(dir)) {
    if (result.fileCount >= maxFiles) break;
    result.fileCount++;
    if (/^readme(\.|$)/i.test(f.name) && !f.rel.includes('/')) result.hasReadme = true;
    if (LOCKFILES.has(f.name)) result.hasLockfile = true;
    if (f.rel.split('/').slice(0, -1).some((d) => TEST_DIRS.has(d)) || /[._]test\./.test(f.name)) result.hasTests = true;
    result.todoCount += await countTodos(f.abs);
  }
  result.commitHours = await commitHours(dir);
  return result;
}
