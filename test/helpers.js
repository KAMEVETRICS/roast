import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';

export async function makeRepo(files, commitDates = ['2026-01-01T12:00:00+01:00']) {
  const dir = await mkdtemp(join(tmpdir(), 'uncle-fixture-'));
  const git = (args, env = {}) => execFileSync('git', args, { cwd: dir, env: { ...process.env, ...env }, stdio: 'pipe' });
  git(['init', '-q']);
  git(['config', 'user.name', 't']);
  git(['config', 'user.email', 't@t']);
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), content);
  }
  commitDates.forEach((date, i) => {
    git(['add', '-A']);
    git(['commit', '-q', '--allow-empty', '-m', `c${i}`], { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
  });
  return dir;
}
