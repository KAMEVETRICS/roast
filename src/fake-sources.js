import { githubFacts } from './roast.js';
import { instagramFacts, tiktokFacts, xFacts, webFacts } from './social-facts.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ago = (now, days) => new Date(now - days * 24 * 3600 * 1000).toISOString();

export function fakeSources(delayMs = 1500) {
  const github = {
    user: async (login) => (login.toLowerCase() === 'ghost' ? null : {
      login, name: null, created_at: '2019-03-01T00:00:00Z', followers: 4, following: 87, public_repos: 2,
    }),
    repos: async () => [
      { name: 'todo-app', fork: false, size: 0, forks_count: 0, stargazers_count: 0, language: 'JavaScript', pushed_at: '2022-05-01T00:00:00Z' },
      { name: 'portfolio', fork: false, size: 0, forks_count: 1, stargazers_count: 2, language: 'HTML', pushed_at: '2026-11-01T00:00:00Z' },
    ],
  };
  const ghost = (t) => t.handle.toLowerCase() === 'ghost';
  return {
    github: async (t, now) => { await wait(delayMs); return githubFacts(t.handle, { github, cloneRepo: async () => false, now }); },
    instagram: async (t, now) => {
      await wait(delayMs);
      if (ghost(t)) return null;
      return instagramFacts([{
        username: t.handle, fullName: null, biography: 'CEO | Founder | Blessed and highly favoured', followersCount: 412,
        followsCount: 2310, postsCount: 47, latestPosts: [
          { caption: 'Monday motivation #blessed', hashtags: ['blessed'], likesCount: 14, commentsCount: 2, timestamp: ago(now, 41), type: 'Image' },
          { caption: 'New week new me #blessed #grind', hashtags: ['blessed', 'grind'], likesCount: 33, commentsCount: 4, timestamp: ago(now, 60), type: 'Video' },
          { caption: 'Jollof Sunday', hashtags: [], likesCount: 5, commentsCount: 0, timestamp: ago(now, 75), type: 'Image' },
        ],
      }], now);
    },
    tiktok: async (t, now) => {
      await wait(delayMs);
      if (ghost(t)) return null;
      const authorMeta = { name: t.handle, nickName: t.handle, signature: 'Content creator | DM for promo', fans: 210, following: 980, heart: 3100, video: 140 };
      return tiktokFacts([
        { text: 'Trying the new trend #fyp', playCount: 640, diggCount: 21, createTimeISO: ago(now, 2), musicMeta: { musicName: 'Calm Down' }, hashtags: [{ name: 'fyp' }], authorMeta },
        { text: 'Part 3 (part 1 and 2 flopped)', playCount: 88, diggCount: 3, createTimeISO: ago(now, 5), musicMeta: { musicName: 'Calm Down' }, hashtags: [], authorMeta },
      ], now);
    },
    x: async (t, now) => {
      await wait(delayMs);
      if (ghost(t)) return null;
      const author = { userName: t.handle, name: t.handle, description: 'Tech bro. Arsenal. Opinions are mine.', location: 'Lagos',
        followers: 318, following: 1290, statusesCount: 18400, createdAt: 'Tue Jan 01 00:00:00 +0000 2019', isBlueVerified: true };
      return xFacts([
        { type: 'tweet', text: 'Arsenal will win the league this year', likeCount: 2, isReply: false, createdAt: ago(now, 1), author },
        { type: 'tweet', text: '@someone you are wrong and I will explain why', likeCount: 0, isReply: true, createdAt: ago(now, 1), author },
        { type: 'tweet', text: 'gm', likeCount: 9, isReply: false, createdAt: ago(now, 3), author },
      ], t.handle, now);
    },
    web: async (t, now) => {
      await wait(delayMs);
      if (t.handle.startsWith('ghost')) return null;
      return webFacts({
        markdown: '# Hi, I am a passionate developer\n\nI build innovative, world-class solutions on my journey.\n\nLorem ipsum dolor sit amet.\n\n© 2019 Me',
        metadata: { title: 'My Portfolio', statusCode: 200 },
      }, t, now);
    },
  };
}
