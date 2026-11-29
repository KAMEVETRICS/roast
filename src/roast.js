import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectRepo } from './inspect.js';
import { buildFacts } from './facts.js';
import { instagramFacts, tiktokFacts, xFacts, webFacts } from './social-facts.js';
import { askUncle } from './uncle.js';

const MAX_CLONES = 3;
const MAX_SIZE_KB = 50000;

const ACTORS = {
  instagram: 'apify~instagram-profile-scraper',
  tiktok: 'clockworks~tiktok-scraper',
  x: 'apidojo~tweet-scraper',
};

function pickRepos(repos) {
  return repos
    .filter((r) => !r.fork && r.size > 0 && r.size <= MAX_SIZE_KB)
    .sort((a, b) => (b.stargazers_count - a.stargazers_count) || (new Date(b.pushed_at) - new Date(a.pushed_at)))
    .slice(0, MAX_CLONES);
}

async function inspectOne(repo, cloneRepo) {
  const tmp = await mkdtemp(join(tmpdir(), 'uncle-'));
  try {
    const dest = join(tmp, 'repo');
    if (!(await cloneRepo(repo.clone_url, dest))) return null;
    return await inspectRepo(dest);
  } catch (err) {
    console.warn(`inspect failed for ${repo.name}: ${err.message}`);
    return null;
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

export async function githubFacts(login, { github, cloneRepo, now }) {
  const profile = await github.user(login);
  if (!profile) return null;
  const repos = await github.repos(profile.login);
  const inspections = {};
  const picked = pickRepos(repos);
  const results = await Promise.all(picked.map((r) => inspectOne(r, cloneRepo)));
  picked.forEach((r, i) => { if (results[i]) inspections[r.name] = results[i]; });
  return { platform: 'github', handle: profile.login, ...buildFacts({ profile, repos, inspections, now }) };
}

export function makeSources({ github, cloneRepo, apify, firecrawl }) {
  return {
    github: (t, now) => githubFacts(t.handle, { github, cloneRepo, now }),
    instagram: async (t, now) => instagramFacts(await apify.run(ACTORS.instagram, { usernames: [t.handle] }), now),
    tiktok: async (t, now) => tiktokFacts(await apify.run(ACTORS.tiktok, {
      profiles: [t.handle], resultsPerPage: 8, profileScrapeSections: ['videos'], profileSorting: 'latest',
      shouldDownloadVideos: false, shouldDownloadCovers: false, shouldDownloadSubtitles: false, shouldDownloadSlideshowImages: false,
    }), now),
    x: async (t, now) => xFacts(await apify.run(ACTORS.x, { twitterHandles: [t.handle], maxItems: 20, sort: 'Latest' }), t.handle, now),
    web: async (t, now) => webFacts(await firecrawl.scrape(t.url), t, now),
  };
}

export async function roast(target, { sources, llm, store, now = new Date(), id, pickFlavor }) {
  const source = sources[target.platform];
  if (!source) throw new Error(`no source for platform ${target.platform}`);
  const facts = await source(target, now);
  if (!facts) return { status: 'not_found' };
  const lastVisit = await store.getVisit(target.key);
  const flavor = pickFlavor ? pickFlavor({ platform: target.platform, lastVisit }) : undefined;
  const { lines, grudgeRepo, complaints } = await askUncle(facts, lastVisit, llm, flavor);
  const saved = await store.saveRoast({
    platform: target.platform, handle: facts.handle ?? target.handle, url: target.url, uncle: flavor?.persona.name ?? null,
    lines, facts, createdAt: now.toISOString(),
  }, id);
  await store.saveVisit(target.key, {
    date: now.toISOString(), grudgeRepo: grudgeRepo ?? lastVisit?.grudgeRepo ?? null, complaints,
    persona: flavor?.persona.name ?? null, rival: flavor?.rival.name ?? null,
  });
  return { status: 'ok', id: saved };
}
