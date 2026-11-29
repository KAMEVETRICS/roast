import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages, parseUncleReply, fallbackRoast, askUncle } from '../src/uncle.js';

const facts = {
  login: 'ada', name: 'Ada', accountAgeYears: 6, followers: 3, following: 40, publicRepos: 4,
  totalStars: 6, forksOfTheirs: 5, topLanguages: ['JavaScript'], emptyRepos: ['empty'], staleRepos: ['old'],
  noReadme: ['app'], noTests: ['app'], todoCount: 9, nightCommitShare: 0.5, inspected: ['app'], grudgeCandidate: 'app',
};
const zero = { ...facts, publicRepos: 0, totalStars: 0, forksOfTheirs: 0, topLanguages: [], emptyRepos: [], staleRepos: [],
  noReadme: [], noTests: [], todoCount: 0, nightCommitShare: 0, inspected: [], grudgeCandidate: null };
const reply = { lines: ['a', 'b'], grudgeRepo: 'app', complaints: ['no README in app'] };

test('messages carry the facts, the grudge and cousin Chidi, never Thanksgiving', () => {
  const { system, user } = buildMessages(facts, null);
  const all = system + user;
  assert.match(user, /ada/);
  assert.match(all, /app/);
  assert.match(all, /Chidi/);
  assert.doesNotMatch(all, /thanksgiving/i);
});

test('a previous visit is passed through with its complaints and month', () => {
  const { user } = buildMessages(facts, { date: '2026-11-02T00:00:00Z', grudgeRepo: 'old', complaints: ['README still missing'] });
  assert.match(user, /README still missing/);
  assert.match(user, /November/);
  assert.match(user, /old/);
});

test('parses bare, fenced and prose-wrapped JSON', () => {
  const j = JSON.stringify(reply);
  assert.deepEqual(parseUncleReply(j), reply);
  assert.deepEqual(parseUncleReply('```json\n' + j + '\n```'), reply);
  assert.deepEqual(parseUncleReply('Here you go:\n' + j + '\nEnjoy'), reply);
});

test('rejects garbage and empty lines', () => {
  assert.equal(parseUncleReply('lol no'), null);
  assert.equal(parseUncleReply(JSON.stringify({ ...reply, lines: [] })), null);
});

test('askUncle falls back when the LLM returns garbage or throws', async () => {
  assert.deepEqual(await askUncle(facts, null, async () => 'lol'), fallbackRoast(facts));
  assert.deepEqual(await askUncle(facts, null, async () => { throw new Error('down'); }), fallbackRoast(facts));
  assert.deepEqual(await askUncle(facts, null, async () => JSON.stringify(reply)), reply);
});

test('fallback says "1 fork", not "1 forks"', () => {
  const text = fallbackRoast({ ...facts, forksOfTheirs: 1 }).lines.join('\n');
  assert.match(text, /\b1 fork\b/);
  assert.doesNotMatch(text, /\b1 forks\b/);
});

test('fallback roasts even a zero-repo user', () => {
  const r = fallbackRoast(zero);
  assert.ok(r.lines.length >= 3);
  assert.equal(r.grudgeRepo, null);
});

const insta = { platform: 'instagram', handle: 'ada', name: 'Ada', bio: 'CEO | Founder', followers: 410, following: 2300,
  posts: 47, recentPosts: 3, avgLikes: 18, topHashtags: ['blessed'], daysSinceLastPost: 40, grudgeCandidate: 'your post "Food"' };

test('messages name the platform and bring that platform\'s material', () => {
  const { user } = buildMessages(insta, null);
  assert.match(user, /PLATFORM: Instagram/);
  assert.match(user, /school fees/);
  assert.doesNotMatch(user, /Lekki/);
  assert.match(buildMessages(facts, null).user, /PLATFORM: GitHub/);
});

test('the system prompt forbids comments on looks', () => {
  assert.match(buildMessages(insta, null).system, /never comment on anyone's looks/i);
});

test('fallback roasts a social profile from its numbers', () => {
  const text = fallbackRoast(insta).lines.join('\n');
  assert.match(text, /2,300/);
  assert.match(text, /410/);
  assert.match(text, /real job/);
  assert.ok(fallbackRoast(insta).lines.length >= 4);
});

test('fallback never crashes on bare facts from any platform', () => {
  for (const platform of ['instagram', 'tiktok', 'x', 'web', 'github']) {
    const r = fallbackRoast({ platform, handle: 'a' });
    assert.ok(r.lines.length >= 3, platform);
  }
});

test('fallback roasts a website from its footer and buzzwords', () => {
  const text = fallbackRoast({ platform: 'web', handle: 'ada.dev', title: 'Ada | Portfolio', copyrightYear: 2019,
    yearsSinceFooterUpdate: 7, buzzwords: { passionate: 3 }, hasLoremIpsum: true }).lines.join('\n');
  assert.match(text, /2019/);
  assert.match(text, /passionate/);
  assert.match(text, /lorem ipsum/i);
});

const flavor = {
  persona: { name: 'retired headmaster', voice: 'You grade everything like an exam script.' },
  rival: { name: 'Ngozi', who: 'Mrs. Okafor\'s daughter Ngozi, who is a doctor in Canada' },
  moves: ['Twist a Nigerian proverb to fit them.', 'Give one piece of useless advice.', 'Ask when they are getting a real job.'],
  metaphors: ['few likes: "even the gateman did not like it"'],
  opener: 'Open with a long sigh.',
  closer: 'Take this advice free of charge, because you cannot afford it.',
};

test('a flavor sets the kind of uncle, the comparison person, the moves and the opening', () => {
  const { system, user } = buildMessages(insta, null, flavor);
  const all = system + user;
  assert.match(user, /retired headmaster/);
  assert.match(user, /Ngozi, who is a doctor in Canada/);
  for (const m of flavor.moves) assert.ok(user.includes(m), m);
  assert.match(user, /gateman/);
  assert.match(user, /long sigh/);
  assert.doesNotMatch(all, /Chidi/);
});

test('fallback uses the flavor\'s comparison person and closing line', () => {
  for (const platform of ['github', 'instagram', 'web']) {
    const text = fallbackRoast({ ...insta, platform, totalStars: 3, words: 40 }, flavor).lines.join('\n');
    assert.doesNotMatch(text, /Chidi/, platform);
    assert.match(text, /free of charge/, platform);
  }
});
