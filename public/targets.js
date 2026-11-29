export const PLATFORMS = ['github', 'instagram', 'tiktok', 'x', 'web'];
export const PLATFORM_NAMES = { github: 'GitHub', instagram: 'Instagram', tiktok: 'TikTok', x: 'X', web: 'website' };

const HANDLE = {
  github: /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i,
  instagram: /^[a-z0-9._]{1,30}$/i,
  tiktok: /^[a-z0-9._]{2,24}$/i,
  x: /^[a-z0-9_]{1,15}$/i,
};
const PROFILE_URL = {
  github: (h) => `https://github.com/${h}`,
  instagram: (h) => `https://www.instagram.com/${h}/`,
  tiktok: (h) => `https://www.tiktok.com/@${h}`,
  x: (h) => `https://x.com/${h}`,
};
const GITHUB_RESERVED = new Set(['settings', 'orgs', 'explore', 'topics', 'marketplace', 'login', 'about']);
const INSTAGRAM_RESERVED = new Set(['p', 'reel', 'reels', 'explore', 'stories', 'accounts', 'direct', 'tv', 'about', 'developer', 'legal']);
const X_RESERVED = new Set(['home', 'explore', 'search', 'i', 'settings', 'messages', 'notifications', 'intent', 'share', 'hashtag', 'login', 'compose', 'tos', 'privacy']);
const KNOWN_HOST = /^(?:www\.|m\.|mobile\.)?(?:instagram\.com|tiktok\.com|x\.com|twitter\.com|github\.com)(?:[/?#]|$)/i;

function handleTarget(platform, raw) {
  const handle = String(raw ?? '').replace(/^@/, '');
  if (!HANDLE[platform]?.test(handle)) return null;
  if (platform === 'github' && GITHUB_RESERVED.has(handle.toLowerCase())) return null;
  const key = platform === 'github' ? handle.toLowerCase() : `${platform}--${handle.toLowerCase()}`;
  return { platform, handle, url: PROFILE_URL[platform](handle), key };
}

function fromUrl(text) {
  let u;
  try {
    u = new URL(text);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase().replace(/^(?:www|m|mobile)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  const first = parts[0] ?? '';
  switch (host) {
    case 'github.com':
      return handleTarget('github', first.toLowerCase() === 'orgs' ? parts[1] : first);
    case 'instagram.com':
      return first && !INSTAGRAM_RESERVED.has(first.toLowerCase()) ? handleTarget('instagram', first) : null;
    case 'tiktok.com':
      return first.startsWith('@') ? handleTarget('tiktok', first.slice(1)) : null;
    case 'x.com':
    case 'twitter.com':
      return first && !X_RESERVED.has(first.toLowerCase()) ? handleTarget('x', first) : null;
    default:
      break;
  }
  if (!host.includes('.') || /^[\d.]+$/.test(host) || host.startsWith('[')) return null;
  u.hash = '';
  return { platform: 'web', handle: host, url: u.href, key: `web--${host}` };
}

export function parseTarget(input, hint) {
  const s = String(input ?? '').trim();
  if (!s || /\s/.test(s)) return null;
  const scheme = /^[a-z][a-z0-9+.-]*:/i.test(s);
  if (scheme && !/^https?:\/\//i.test(s)) return null;
  const looksLikeLink = scheme || s.includes('/') || KNOWN_HOST.test(s);
  if (looksLikeLink) return fromUrl(scheme ? s : `https://${s}`);

  if (hint === 'instagram' || hint === 'tiktok' || hint === 'x' || hint === 'github') return handleTarget(hint, s);
  if (s.includes('.') && !s.startsWith('@')) return fromUrl(`https://${s}`);
  return handleTarget('github', s);
}

export function parseGithub(input) {
  const t = parseTarget(input, 'github');
  return t && t.platform === 'github' ? t.handle : null;
}
