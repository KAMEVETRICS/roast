import { parseTarget, PLATFORM_NAMES } from './targets.js';
import { createBook } from './book.js';

const $ = (id) => document.getElementById(id);
const form = $('form'), input = $('url'), go = $('go'), errorEl = $('error');
const visit = $('visit'), statusEl = $('status'), after = $('after');
const uncle = document.querySelector('.uncle');
const chips = [...document.querySelectorAll('.chip')];
const peep = $('peep'), flashEl = $('flash');
const reduceMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const book = createBook({
  area: $('book-area'), book: $('book'), flight: $('flight'),
  prev: $('prev'), next: $('next'), pageNo: $('page-no'), transcript: $('transcript'),
}, { reduceMotion });

const PLACEHOLDER = {
  instagram: 'instagram.com/your-name',
  tiktok: 'tiktok.com/@your-name',
  x: 'x.com/your-name',
  github: 'github.com/your-name',
  web: 'your-website.com',
};
const WAITING = {
  start: ['Uncle is parking his car...', 'Uncle is greeting everybody at the gate...'],
  github: ['Uncle is looking inside your repos...', 'Uncle is counting your TODOs...'],
  instagram: ['Uncle is scrolling your Instagram...', 'Uncle is reading your captions...', 'Uncle is counting your hashtags...'],
  tiktok: ['Uncle is going through your TikToks...', 'Uncle is checking your views...'],
  x: ['Uncle is reading your tweets...', 'Uncle is counting your replies...'],
  web: ['Uncle is reading your website...', 'Uncle is checking your footer...'],
  end: ['Uncle is calling your cousin Chidi to compare...', 'Uncle is putting on his reading glasses...', 'Still coming. Uncle walks slowly...'],
};
const POLL_MS = 1500;
const GIVE_UP_MS = 180000;

let platform = 'instagram';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function choose(p) {
  platform = p;
  for (const c of chips) c.setAttribute('aria-checked', String(c.dataset.platform === p));
  input.placeholder = PLACEHOLDER[p];
}
for (const c of chips) c.addEventListener('click', () => { choose(c.dataset.platform); input.focus(); });
input.addEventListener('input', () => {
  const v = input.value.trim();
  if (!/[/.]/.test(v)) return;
  const t = parseTarget(v);
  if (t && (v.includes('/') || t.platform === 'web')) choose(t.platform);
});

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.hidden = !msg;
}

function clearRoast() {
  book.clear();
  after.hidden = true;
}

function show(roast) {
  visit.hidden = false;
  const where = roast.platform && roast.platform !== 'web' ? ` on ${PLATFORM_NAMES[roast.platform]}` : '';
  statusEl.textContent = `Uncle has visited ${roast.handle ?? roast.login}${where}.`;
  book.show(roast);
  after.hidden = false;
  $('book-area').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
}

async function waitForRoast(id) {
  const started = Date.now();
  for (;;) {
    const res = await fetch(`/api/roast/${id}`);
    const body = await res.json();
    if (res.status === 200) return body;
    if (res.status !== 202) throw new Error(body.error);
    if (Date.now() - started > GIVE_UP_MS) throw new Error('Uncle got lost on the way. Try again small time.');
    await sleep(POLL_MS);
  }
}

function startPeeping() {
  if (reduceMotion) return;
  peep.classList.remove('snap');
  peep.hidden = false;
  void peep.offsetWidth;
  peep.classList.add('peeping');
}

function stopPeeping() {
  peep.hidden = true;
  peep.classList.remove('peeping', 'snap');
}

async function snap() {
  if (reduceMotion || peep.hidden) return stopPeeping();
  statusEl.textContent = 'Hold am there. Smile!';
  peep.classList.remove('peeping');
  void peep.offsetWidth;
  peep.classList.add('snap');
  await sleep(950);
  flashEl.classList.remove('go');
  void flashEl.offsetWidth;
  flashEl.classList.add('go');
  statusEl.textContent = '*click*';
  await sleep(650);
  stopPeeping();
}

function startWaiting(p) {
  const lines = [...WAITING.start, ...(WAITING[p] ?? []), ...WAITING.end];
  let i = 0;
  statusEl.textContent = lines[0];
  const ticker = setInterval(() => { statusEl.textContent = lines[Math.min(++i, lines.length - 1)]; }, 2400);
  return () => clearInterval(ticker);
}

async function searchThenShow(id, waitingFor) {
  const stopWaiting = startWaiting(waitingFor);
  startPeeping();
  try {
    const roast = await waitForRoast(id);
    stopWaiting();
    await snap();
    return roast;
  } catch (err) {
    stopWaiting();
    stopPeeping();
    throw err;
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('');
  const target = parseTarget(input.value, platform);
  if (!target) return showError('Is this a link? Bring correct one.');
  go.disabled = true;
  visit.hidden = false;
  clearRoast();
  uncle.classList.remove('arriving');
  void uncle.offsetWidth;
  uncle.classList.add('arriving');
  try {
    const res = await fetch('/api/roast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: input.value, platform }),
    });
    const body = await res.json();
    if (res.status !== 202 && res.status !== 200) throw new Error(body.error);
    const roast = await searchThenShow(body.id, target.platform);
    history.pushState(null, '', `/r/${body.id}`);
    show(roast);
  } catch (err) {
    visit.hidden = true;
    showError(err.message || 'Something spoil. Try again.');
  } finally {
    go.disabled = false;
  }
});

$('share').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $('share').textContent = 'Copied. Send it to Chidi.';
  } catch {
    $('share').textContent = location.href;
  }
});

$('again').addEventListener('click', () => {
  history.pushState(null, '', '/');
  visit.hidden = true;
  clearRoast();
  input.value = '';
  input.focus();
});

async function openShared(id) {
  visit.hidden = false;
  clearRoast();
  try {
    const res = await fetch(`/api/roast/${id}`);
    const body = await res.json();
    if (res.status === 200) return show(body);
    if (res.status !== 202) throw new Error(body.error);
    show(await searchThenShow(id, 'start'));
  } catch (err) {
    visit.hidden = true;
    showError(err.message);
  }
}

const m = location.pathname.match(/^\/r\/([a-z0-9]{10})$/);
if (m) openShared(m[1]);
