const YEAR_MS = 365.25 * 24 * 3600 * 1000;
const STALE_YEARS = 2;

function topN(values, n) {
  const counts = new Map();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([v]) => v);
}

function grudgeScore(i) {
  return (i.hasReadme ? 0 : 10) + (i.hasTests ? 0 : 10) + i.todoCount;
}

export function buildFacts({ profile, repos, inspections, now }) {
  const own = repos.filter((r) => !r.fork);
  const inspected = Object.keys(inspections);
  const entries = Object.entries(inspections);
  const hours = entries.flatMap(([, i]) => i.commitHours);
  const night = hours.filter((h) => h >= 0 && h <= 4).length;

  let grudgeCandidate = null;
  let worst = -1;
  for (const [name, i] of entries) {
    const s = grudgeScore(i);
    if (s > worst) [worst, grudgeCandidate] = [s, name];
  }

  return {
    login: profile.login,
    name: profile.name ?? null,
    accountAgeYears: Math.floor((now - new Date(profile.created_at)) / YEAR_MS),
    followers: profile.followers ?? 0,
    following: profile.following ?? 0,
    publicRepos: profile.public_repos ?? repos.length,
    totalStars: own.reduce((n, r) => n + (r.stargazers_count ?? 0), 0),
    forksOfTheirs: own.reduce((n, r) => n + (r.forks_count ?? 0), 0),
    topLanguages: topN(own.map((r) => r.language), 3),
    emptyRepos: own.filter((r) => r.size === 0).map((r) => r.name),
    staleRepos: own.filter((r) => r.pushed_at && (now - new Date(r.pushed_at)) / YEAR_MS > STALE_YEARS).map((r) => r.name),
    noReadme: entries.filter(([, i]) => !i.hasReadme).map(([n]) => n),
    noTests: entries.filter(([, i]) => !i.hasTests).map(([n]) => n),
    todoCount: entries.reduce((n, [, i]) => n + i.todoCount, 0),
    nightCommitShare: hours.length ? Math.round((night / hours.length) * 100) / 100 : 0,
    inspected,
    grudgeCandidate,
  };
}
