import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo } from './helpers.js';
import { inspectRepo } from '../src/inspect.js';

test('finds README, tests, lockfile and counts TODO/FIXME', async () => {
  const dir = await makeRepo({
    'README.md': '# hi',
    'test/a.test.js': 'ok',
    'package-lock.json': '{}',
    'src/index.js': '// TODO x\n# FIXME y\n',
  });
  const r = await inspectRepo(dir);
  assert.equal(r.hasReadme, true);
  assert.equal(r.hasTests, true);
  assert.equal(r.hasLockfile, true);
  assert.equal(r.todoCount, 2);
  assert.equal(r.fileCount, 4);
});

test('empty-ish repo reports nothing', async () => {
  const r = await inspectRepo(await makeRepo({ '.gitignore': 'x' }));
  assert.equal(r.hasReadme, false);
  assert.equal(r.hasTests, false);
  assert.equal(r.hasLockfile, false);
  assert.equal(r.todoCount, 0);
});

test('commit hours are in the author\'s own timezone, newest first', async () => {
  const dir = await makeRepo({ 'a.txt': 'a' }, ['2026-01-01T03:15:00+01:00', '2026-01-01T14:00:00+01:00']);
  const r = await inspectRepo(dir);
  assert.deepEqual(r.commitHours, [14, 3]);
});
