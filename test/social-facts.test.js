import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instagramFacts, tiktokFacts, xFacts, webFacts } from '../src/social-facts.js';

const now = new Date('2026-11-28T12:00:00Z');

test('instagram: profile numbers, rhythm, hashtags and best/worst post', () => {
  const items = [{
    username: 'ada', fullName: 'Ada O', biography: 'CEO | Founder | God first', followersCount: 410, followsCount: 2300,
    postsCount: 47, verified: false, private: false, externalUrl: 'https://linktr.ee/ada',
    latestPosts: [
      { caption: 'Grateful #blessed #mondaymotivation', hashtags: ['blessed', 'mondaymotivation'], likesCount: 12, commentsCount: 1, timestamp: '2026-11-20T02:30:00.000Z', type: 'Image' },
      { caption: 'New week new me #blessed', hashtags: ['blessed'], likesCount: 40, commentsCount: 5, timestamp: '2026-11-10T12:00:00.000Z', type: 'Video' },
      { caption: 'Food', hashtags: [], likesCount: 3, commentsCount: 0, timestamp: '2026-10-01T19:00:00.000Z', type: 'Sidecar' },
    ],
  }];
  const f = instagramFacts(items, now);
  assert.equal(f.platform, 'instagram');
  assert.equal(f.handle, 'ada');
  assert.equal(f.name, 'Ada O');
  assert.equal(f.followers, 410);
  assert.equal(f.following, 2300);
  assert.equal(f.followingPerFollower, 5.61);
  assert.equal(f.posts, 47);
  assert.equal(f.recentPosts, 3);
  assert.equal(f.avgLikes, 18);
  assert.equal(f.avgComments, 2);
  assert.deepEqual(f.topHashtags, ['blessed', 'mondaymotivation']);
  assert.equal(f.daysSinceLastPost, 8);
  assert.deepEqual(f.bestPost, { caption: 'New week new me #blessed', likes: 40 });
  assert.deepEqual(f.worstPost, { caption: 'Food', likes: 3 });
  assert.equal(f.grudgeCandidate, 'your post "Food"');
});

test('text we shorten is marked with an ellipsis, so uncle does not think they stopped mid-sentence', () => {
  const long = 'We are focused on improving all our business operations, including the store, the shipping and the support desk';
  const f = instagramFacts([{ username: 'a', latestPosts: [{ caption: long, likesCount: 1 }, { caption: 'ok', likesCount: 9 }] }], now);
  assert.ok(f.captions[0].endsWith('…'), f.captions[0]);
  assert.ok(f.captions[0].length <= 101);
  assert.ok(f.grudgeCandidate.endsWith('…"'), f.grudgeCandidate);
  assert.equal(f.captions[1], 'ok');
});

test('instagram: missing or errored profile is not found', () => {
  assert.equal(instagramFacts([], now), null);
  assert.equal(instagramFacts([{ error: 'not_found', errorDescription: 'Page not found' }], now), null);
  assert.equal(instagramFacts([{ url: 'x' }], now), null);
});

test('instagram: a private account still gets roasted from its numbers', () => {
  const f = instagramFacts([{ username: 'shy', followersCount: 20, followsCount: 30, postsCount: 4, private: true, latestPosts: [] }], now);
  assert.equal(f.private, true);
  assert.equal(f.recentPosts, 0);
  assert.equal(f.avgLikes, null);
  assert.equal(f.grudgeCandidate, null);
});

test('tiktok: author numbers, views, sounds and hashtags', () => {
  const author = { name: 'ada', nickName: 'Ada', signature: 'Content creator', fans: 150, following: 900, heart: 4000, video: 85, verified: false };
  const items = [
    { text: 'Dancing again #fyp', playCount: 1200, diggCount: 30, commentCount: 2, createTimeISO: '2026-11-25T03:00:00.000Z', musicMeta: { musicName: 'original sound' }, hashtags: [{ name: 'fyp' }], authorMeta: author },
    { text: 'Part 2', playCount: 300, diggCount: 5, commentCount: 0, createTimeISO: '2026-11-01T10:00:00.000Z', musicMeta: { musicName: 'Calm Down' }, hashtags: [], authorMeta: author },
  ];
  const f = tiktokFacts(items, now);
  assert.equal(f.platform, 'tiktok');
  assert.equal(f.handle, 'ada');
  assert.equal(f.bio, 'Content creator');
  assert.equal(f.followers, 150);
  assert.equal(f.following, 900);
  assert.equal(f.totalLikes, 4000);
  assert.equal(f.videos, 85);
  assert.equal(f.avgViews, 750);
  assert.deepEqual(f.mostViewed, { caption: 'Dancing again #fyp', views: 1200 });
  assert.deepEqual(f.leastViewed, { caption: 'Part 2', views: 300 });
  assert.deepEqual(f.topSounds, ['original sound', 'Calm Down']);
  assert.deepEqual(f.topHashtags, ['fyp']);
  assert.equal(f.daysSinceLastPost, 3);
  assert.equal(f.grudgeCandidate, 'your video "Part 2"');
  assert.equal(tiktokFacts([], now), null);
  assert.equal(tiktokFacts([{ text: 'no author' }], now), null);
});

test('x: profile numbers, replies, best and worst post, from their own posts only', () => {
  const author = { userName: 'Ada', name: 'Ada O', description: 'Tech bro | Arsenal', location: 'Lagos', followers: 300, following: 1200,
    statusesCount: 15000, createdAt: 'Tue Jan 01 00:00:00 +0000 2019', isBlueVerified: true };
  const items = [
    { type: 'tweet', text: 'Arsenal will win the league', likeCount: 2, replyCount: 1, viewCount: 120, createdAt: 'Thu Nov 27 02:10:00 +0000 2026', isReply: false, author },
    { type: 'tweet', text: '@someone you are wrong', likeCount: 0, isReply: true, createdAt: 'Wed Nov 26 10:00:00 +0000 2026', author },
    { type: 'tweet', text: 'gm', likeCount: 10, isReply: false, createdAt: 'Tue Nov 25 07:00:00 +0000 2026', author },
    { type: 'tweet', text: 'someone else', likeCount: 99, author: { userName: 'other' } },
  ];
  const f = xFacts(items, 'ada', now);
  assert.equal(f.platform, 'x');
  assert.equal(f.handle, 'Ada');
  assert.equal(f.bio, 'Tech bro | Arsenal');
  assert.equal(f.location, 'Lagos');
  assert.equal(f.followers, 300);
  assert.equal(f.following, 1200);
  assert.equal(f.posts, 15000);
  assert.equal(f.paysForBlueTick, true);
  assert.equal(f.accountAgeYears, 7);
  assert.equal(f.recentPosts, 3);
  assert.equal(f.replyShare, 0.33);
  assert.equal(f.avgLikes, 4);
  assert.deepEqual(f.mostLiked, { text: 'gm', likes: 10 });
  assert.equal(f.daysSinceLastPost, 1);
  assert.equal(f.grudgeCandidate, 'your post "Arsenal will win the league"');
  assert.equal(xFacts([], 'ada', now), null);
  assert.equal(xFacts([{ type: 'tweet', author: { userName: 'other' } }], 'ada', now), null);
  assert.equal(xFacts([{ noResults: true }], 'ada', now), null);
});

test('web: title, buzzwords, footer year, lorem ipsum, and a short excerpt', () => {
  const scrape = {
    markdown: '# Ada Okafor\n\nI am a passionate, innovative full-stack developer on a journey.\n\n## Services\n\n![me](a.png)\n\n[Contact](mailto:a@b.c)\n\nLorem ipsum dolor sit amet\n\n© 2019 Ada. All rights reserved.',
    metadata: { title: 'Ada | Portfolio', description: 'Welcome to my website', statusCode: 200 },
  };
  const f = webFacts(scrape, { handle: 'example.com', url: 'https://example.com/' }, now);
  assert.equal(f.platform, 'web');
  assert.equal(f.handle, 'example.com');
  assert.equal(f.title, 'Ada | Portfolio');
  assert.deepEqual(f.headings, ['Ada Okafor', 'Services']);
  assert.deepEqual(f.buzzwords, { passionate: 1, innovative: 1, journey: 1 });
  assert.equal(f.copyrightYear, 2019);
  assert.equal(f.yearsSinceFooterUpdate, 7);
  assert.equal(f.hasLoremIpsum, true);
  assert.equal(f.images, 1);
  assert.equal(f.links, 1);
  assert.ok(f.excerpt.startsWith('Ada Okafor I am a passionate'));
  assert.ok(f.excerpt.length <= 500);
  assert.equal(f.grudgeCandidate, 'the page "Ada | Portfolio"');
  assert.equal(webFacts(null, { handle: 'a.com' }, now), null);
  assert.equal(webFacts({ markdown: 'Not found', metadata: { statusCode: 404 } }, { handle: 'a.com' }, now), null);
});
