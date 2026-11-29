const DAY = 24 * 3600 * 1000;
const YEAR = 365.25 * DAY;

function clip(s, n = 100) {
  if (typeof s !== 'string' || !s.trim()) return null;
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n).trimEnd()}…` : t;
}
const round2 = (n) => Math.round(n * 100) / 100;
const ratio = (a, b) => (Number.isFinite(a) && Number.isFinite(b) && b > 0 ? round2(a / b) : null);
const numbers = (xs) => xs.filter((x) => Number.isFinite(x) && x >= 0);
const avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
const daysSince = (date, now) => (date ? Math.floor((now - date) / DAY) : null);

function topN(values, n) {
  const counts = new Map();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([v]) => v);
}

function parseDate(s) {
  if (!s) return null;
  let t = Date.parse(s);
  if (Number.isNaN(t)) {
    const m = String(s).match(/^\w{3} (\w{3}) (\d{1,2}) (\d\d:\d\d:\d\d) ([+-]\d{4}) (\d{4})$/);
    if (m) t = Date.parse(`${m[1]} ${m[2]} ${m[5]} ${m[3]} GMT${m[4]}`);
  }
  return Number.isNaN(t) ? null : new Date(t);
}

const newest = (dates) => dates.filter(Boolean).sort((a, b) => b - a)[0] ?? null;

export function instagramFacts(items, now) {
  const p = items?.[0];
  if (!p || p.error || !p.username) return null;
  const posts = Array.isArray(p.latestPosts) ? p.latestPosts : [];
  const ranked = posts.filter((x) => Number.isFinite(x.likesCount) && x.likesCount >= 0).sort((a, b) => b.likesCount - a.likesCount);
  return {
    platform: 'instagram',
    handle: p.username,
    name: clip(p.fullName, 60),
    bio: clip(p.biography, 160),
    link: p.externalUrl || null,
    followers: p.followersCount ?? null,
    following: p.followsCount ?? null,
    followingPerFollower: ratio(p.followsCount, p.followersCount),
    posts: p.postsCount ?? null,
    verified: Boolean(p.verified),
    private: Boolean(p.private),
    business: p.businessCategoryName || null,
    recentPosts: posts.length,
    avgLikes: avg(numbers(posts.map((x) => x.likesCount))),
    avgComments: avg(numbers(posts.map((x) => x.commentsCount))),
    videoShare: posts.length ? round2(posts.filter((x) => x.type === 'Video').length / posts.length) : null,
    topHashtags: topN(posts.flatMap((x) => x.hashtags ?? []).map((h) => String(h).toLowerCase()), 3),
    daysSinceLastPost: daysSince(newest(posts.map((x) => parseDate(x.timestamp))), now),
    captions: posts.slice(0, 6).map((x) => clip(x.caption, 100)).filter(Boolean),
    bestPost: ranked[0] ? { caption: clip(ranked[0].caption, 80) ?? '', likes: ranked[0].likesCount } : null,
    worstPost: ranked.length > 1 ? { caption: clip(ranked.at(-1).caption, 80) ?? '', likes: ranked.at(-1).likesCount } : null,
    grudgeCandidate: ranked.length ? `your post "${clip(ranked.at(-1).caption, 60) ?? 'with no caption'}"` : null,
  };
}

export function tiktokFacts(items, now) {
  const vids = (items ?? []).filter((v) => v && v.authorMeta);
  if (!vids.length) return null;
  const a = vids[0].authorMeta;
  const ranked = vids.filter((v) => Number.isFinite(v.playCount)).sort((x, y) => y.playCount - x.playCount);
  const followers = a.fans ?? a.followers ?? null;
  return {
    platform: 'tiktok',
    handle: a.name,
    name: clip(a.nickName, 60),
    bio: clip(a.signature, 160),
    link: a.bioLink || null,
    followers,
    following: a.following ?? null,
    followingPerFollower: ratio(a.following, followers),
    totalLikes: a.heart ?? null,
    videos: a.video ?? null,
    verified: Boolean(a.verified),
    recentVideos: vids.length,
    avgViews: avg(numbers(vids.map((v) => v.playCount))),
    avgLikes: avg(numbers(vids.map((v) => v.diggCount))),
    mostViewed: ranked[0] ? { caption: clip(ranked[0].text, 80) ?? '', views: ranked[0].playCount } : null,
    leastViewed: ranked.length > 1 ? { caption: clip(ranked.at(-1).text, 80) ?? '', views: ranked.at(-1).playCount } : null,
    topSounds: topN(vids.map((v) => v.musicMeta?.musicName), 3),
    topHashtags: topN(vids.flatMap((v) => (v.hashtags ?? []).map((h) => String(h?.name ?? '').toLowerCase())), 3),
    daysSinceLastPost: daysSince(newest(vids.map((v) => parseDate(v.createTimeISO))), now),
    captions: vids.slice(0, 6).map((v) => clip(v.text, 100)).filter(Boolean),
    grudgeCandidate: ranked.length ? `your video "${clip(ranked.at(-1).text, 60) ?? 'with no caption'}"` : null,
  };
}

export function xFacts(items, handle, now) {
  const mine = (items ?? []).filter((t) => t?.type === 'tweet' && t.author?.userName?.toLowerCase() === String(handle).toLowerCase());
  if (!mine.length) return null;
  const a = mine[0].author;
  const originals = mine.filter((t) => !t.isReply && !t.isRetweet && Number.isFinite(t.likeCount));
  const byLikes = (xs) => [...xs].sort((x, y) => y.likeCount - x.likeCount);
  const liked = byLikes(mine.filter((t) => Number.isFinite(t.likeCount)));
  const created = parseDate(a.createdAt);
  return {
    platform: 'x',
    handle: a.userName,
    name: clip(a.name, 60),
    bio: clip(a.description, 160),
    location: clip(a.location, 60),
    followers: a.followers ?? null,
    following: a.following ?? null,
    followingPerFollower: ratio(a.following, a.followers),
    posts: a.statusesCount ?? null,
    paysForBlueTick: Boolean(a.isBlueVerified),
    accountAgeYears: created ? Math.floor((now - created) / YEAR) : null,
    recentPosts: mine.length,
    replyShare: round2(mine.filter((t) => t.isReply).length / mine.length),
    avgLikes: avg(numbers(mine.map((t) => t.likeCount))),
    avgViews: avg(numbers(mine.map((t) => t.viewCount))),
    mostLiked: liked[0] ? { text: clip(liked[0].text, 100) ?? '', likes: liked[0].likeCount } : null,
    daysSinceLastPost: daysSince(newest(mine.map((t) => parseDate(t.createdAt))), now),
    samplePosts: mine.slice(0, 6).map((t) => clip(t.text, 100)).filter(Boolean),
    grudgeCandidate: originals.length ? `your post "${clip(byLikes(originals).at(-1).text, 60) ?? '...'}"` : null,
  };
}

const BUZZWORDS = ['passionate', 'innovative', 'synergy', 'rockstar', 'ninja', 'guru', 'disrupt', 'leverage', 'cutting-edge',
  'world-class', 'solutions', 'journey', 'visionary', 'thought leader', 'game-changer', 'seamless', 'empower'];

export function webFacts(scrape, target, now) {
  if (!scrape || (scrape.metadata?.statusCode ?? 200) >= 400) return null;
  const md = String(scrape.markdown ?? '');
  const meta = scrape.metadata ?? {};
  const text = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`|~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const lower = text.toLowerCase();
  const buzzwords = {};
  for (const w of BUZZWORDS) {
    const n = (lower.match(new RegExp(`\\b${w.replace('-', '\\-')}\\b`, 'g')) ?? []).length;
    if (n) buzzwords[w] = n;
  }
  const years = [...md.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => Number(m[1]));
  const copyrightYear = years.length ? Math.max(...years) : null;
  const title = clip(meta.title || meta.ogTitle, 100);
  return {
    platform: 'web',
    handle: target.handle,
    url: target.url ?? null,
    title,
    description: clip(meta.description || meta.ogDescription, 200),
    words: text ? text.split(' ').length : 0,
    headings: md.split('\n').filter((l) => /^#{1,3}\s/.test(l)).map((l) => clip(l.replace(/^#+\s*/, ''), 80)).filter(Boolean).slice(0, 8),
    buzzwords,
    copyrightYear,
    yearsSinceFooterUpdate: copyrightYear ? now.getUTCFullYear() - copyrightYear : null,
    hasLoremIpsum: /lorem ipsum/i.test(md),
    images: (md.match(/!\[[^\]]*\]\([^)]*\)/g) ?? []).length,
    links: (md.match(/(?<!!)\[[^\]]*\]\([^)]*\)/g) ?? []).length,
    excerpt: clip(text, 500) ?? '',
    grudgeCandidate: title ? `the page "${clip(title, 60)}"` : null,
  };
}
