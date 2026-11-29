import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFacts } from '../src/facts.js';

const now = new Date('2026-11-28T12:00:00Z');
const profile = { login: 'ada', name: 'Ada', created_at: '2020-11-28T00:00:00Z', followers: 3, following: 40, public_repos: 4 };
const repo = (o) => ({ fork: false, size: 100, forks_count: 0, stargazers_count: 0, language: 'JavaScript', pushed_at: '2026-10-01T00:00:00Z', ...o });
const repos = [
  repo({ name: 'empty', size: 0 }),
  repo({ name: 'old', pushed_at: '2023-01-01T00:00:00Z', language: 'Python', forks_count: 2, stargazers_count: 5 }),
  repo({ name: 'app', forks_count: 3, stargazers_count: 1 }),
  repo({ name: 'someone-elses', fork: true, forks_count: 100, language: 'Go' }),
];
const insp = (o) => ({ hasReadme: true, hasTests: true, todoCount: 0, hasLockfile: true, fileCount: 5, commitHours: [], ...o });
const inspections = {
  app: insp({ hasReadme: false, hasTests: false, todoCount: 9, commitHours: [3, 14] }),
  old: insp({ hasTests: false, todoCount: 1, commitHours: [2, 23] }),
};

test('builds facts from profile, repos and inspections', () => {
  const f = buildFacts({ profile, repos, inspections, now });
  assert.equal(f.login, 'ada');
  assert.equal(f.accountAgeYears, 6);
  assert.deepEqual(f.emptyRepos, ['empty']);
  assert.deepEqual(f.staleRepos, ['old']);
  assert.equal(f.forksOfTheirs, 5);
  assert.equal(f.totalStars, 6);
  assert.deepEqual(f.topLanguages, ['JavaScript', 'Python']);
  assert.deepEqual(f.noReadme, ['app']);
  assert.deepEqual(f.noTests.sort(), ['app', 'old']);
  assert.equal(f.todoCount, 10);
  assert.equal(f.nightCommitShare, 0.5);
  assert.deepEqual(f.inspected.sort(), ['app', 'old']);
  assert.equal(f.grudgeCandidate, 'app');
});

test('zero repos does not throw', () => {
  const f = buildFacts({ profile: { ...profile, public_repos: 0 }, repos: [], inspections: {}, now });
  assert.deepEqual(f.emptyRepos, []);
  assert.deepEqual(f.topLanguages, []);
  assert.equal(f.nightCommitShare, 0);
  assert.equal(f.grudgeCandidate, null);
});
