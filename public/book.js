import { PLATFORM_NAMES } from './targets.js';

export function bookLayout(lineCount, mode) {
  const total = lineCount + 2;
  const leaves = [];
  if (mode === 'single') {
    for (let i = 0; i < total; i++) leaves.push({ front: i, back: null });
    return leaves;
  }
  for (let i = 0; i < total; i += 2) leaves.push({ front: i, back: i + 1 < total ? i + 1 : null });
  return leaves;
}

export function positions(leaves, mode) {
  if (mode === 'single') return leaves.length;
  return leaves.at(-1).back === null ? leaves.length : leaves.length + 1;
}

export function visibleAt(leaves, mode, at) {
  if (mode === 'single') return { left: null, right: leaves[at]?.front ?? null };
  return { left: at > 0 ? leaves[at - 1].back : null, right: at < leaves.length ? leaves[at].front : null };
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const SPREAD_MIN_WIDTH = 620;
const TURN_MS = { spread: 5200, single: 3800 };
const FLIP_MS = 1150;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function dateText(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function createBook(els, { reduceMotion = false } = {}) {
  let roast = null;
  let mode = null;
  let leaves = [];
  let leafEls = [];
  let at = 0;
  let timer = null;
  let autoplay = false;
  let swiped = false;

  const who = () => roast.handle ?? roast.login;
  const where = () => (roast.platform && roast.platform !== 'web' ? PLATFORM_NAMES[roast.platform] : 'website');

  function content(i) {
    const n = roast.lines.length;
    if (i === null) {
      const blank = el('div', 'page blank');
      blank.append(el('span', 'ornament', '❦'));
      return blank;
    }
    if (i === 0) {
      const cover = el('div', 'cover');
      cover.append(el('p', 'cover-kicker', 'Uncle’s book of'), el('p', 'cover-title', who()),
        el('p', 'cover-sub', [where(), dateText(roast.createdAt)].filter(Boolean).join(' · ')));
      const face = document.createElementNS(SVG_NS, 'svg');
      face.setAttribute('class', 'cover-uncle');
      face.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG_NS, 'use');
      use.setAttribute('href', '#uncle-scene');
      face.append(use);
      cover.append(face);
      return cover;
    }
    if (i === n + 1) {
      const end = el('div', 'page end');
      end.append(el('p', 'end-title', 'The end.'), el('p', 'end-sub', 'Uncle has spoken. For now.'));
      if (roast.uncle) end.append(el('p', 'end-sign', `\u2014 your uncle, the ${roast.uncle}`));
      end.append(el('p', 'folio', String(i)));
      return end;
    }
    const page = el('div', 'page');
    page.append(el('p', 'running', `${who()} · ${where()}`), el('p', 'page-text', roast.lines[i - 1]), el('p', 'folio', String(i)));
    return page;
  }

  function update() {
    leafEls.forEach((leafEl, i) => {
      leafEl.classList.toggle('flipped', i < at);
      if (!leafEl.classList.contains('turning')) leafEl.style.zIndex = String(i < at ? i + 1 : leaves.length * 2 - i);
    });
    els.book.classList.toggle('cover-only', mode === 'spread' && at === 0);
    const total = positions(leaves, mode);
    els.pageNo.textContent = `${at + 1} / ${total}`;
    els.prev.disabled = at === 0;
    els.next.disabled = at >= total - 1;
  }

  function go(n) {
    const total = positions(leaves, mode);
    const target = Math.max(0, Math.min(total - 1, n));
    if (target === at) return;
    const turning = leafEls[Math.min(at, target)];
    at = target;
    if (turning && !reduceMotion) {
      turning.classList.add('turning');
      turning.style.zIndex = '999';
      clearTimeout(turning.settle);
      turning.settle = setTimeout(() => { turning.classList.remove('turning'); update(); }, FLIP_MS);
    }
    update();
  }

  function schedule() {
    clearTimeout(timer);
    if (!autoplay) return;
    if (at >= positions(leaves, mode) - 1) { autoplay = false; return; }
    timer = setTimeout(() => { go(at + 1); schedule(); }, at === 0 ? 1100 : TURN_MS[mode]);
  }

  function stop() {
    autoplay = false;
    clearTimeout(timer);
  }

  function build(showing = 0) {
    mode = els.area.clientWidth >= SPREAD_MIN_WIDTH ? 'spread' : 'single';
    leaves = bookLayout(roast.lines.length, mode);
    els.book.className = `book ${mode}`;
    const endpaper = el('div', 'endpaper');
    endpaper.append(el('span', null, 'Uncle will visit again.'));
    leafEls = leaves.map((leaf, i) => {
      const leafEl = el('div', 'leaf');
      const front = el('div', 'face front');
      front.append(content(leaf.front));
      const back = el('div', 'face back');
      back.append(mode === 'spread' ? content(leaf.back) : el('div', 'page blank'));
      leafEl.append(front, back);
      leafEl.addEventListener('click', () => {
        if (swiped) { swiped = false; return; }
        stop();
        go(i < at ? at - 1 : at + 1);
      });
      return leafEl;
    });
    els.book.replaceChildren(endpaper, ...leafEls);
    at = mode === 'single' ? showing : (showing % 2 === 0 ? showing / 2 : (showing + 1) / 2);
    at = Math.min(at, positions(leaves, mode) - 1);
    update();
  }

  function makeFlight() {
    els.flight.replaceChildren();
    if (reduceMotion) return;
    for (let i = 0; i < 18; i++) {
      const kind = i % 6 === 0 ? ' booklet' : i % 7 === 3 ? ' booklet coral' : '';
      const s = el('span', `sheet${kind}`);
      s.style.setProperty('--x', `${Math.round(Math.random() * 100)}%`);
      s.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 180)}px`);
      s.style.setProperty('--r', `${Math.round((Math.random() - 0.5) * 720)}deg`);
      s.style.setProperty('--dur', `${(9 + Math.random() * 8).toFixed(1)}s`);
      s.style.setProperty('--delay', `${(-Math.random() * 16).toFixed(1)}s`);
      s.style.setProperty('--s', (0.6 + Math.random() * 0.8).toFixed(2));
      els.flight.append(s);
    }
  }

  els.prev.addEventListener('click', () => { stop(); go(at - 1); });
  els.next.addEventListener('click', () => { stop(); go(at + 1); });
  els.area.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { stop(); go(at + 1); }
    if (e.key === 'ArrowLeft') { stop(); go(at - 1); }
  });
  let downX = null;
  els.book.addEventListener('pointerdown', (e) => { downX = e.clientX; });
  els.book.addEventListener('pointerup', (e) => {
    if (downX === null) return;
    const dx = e.clientX - downX;
    downX = null;
    if (Math.abs(dx) < 40) return;
    swiped = true;
    stop();
    go(dx < 0 ? at + 1 : at - 1);
  });
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!roast || els.area.hidden) return;
      const next = els.area.clientWidth >= SPREAD_MIN_WIDTH ? 'spread' : 'single';
      if (next === mode) return;
      const seen = visibleAt(leaves, mode, at);
      build(seen.right ?? seen.left ?? 0);
    }, 150);
  });

  return {
    show(r) {
      stop();
      roast = r;
      els.transcript.replaceChildren(...r.lines.map((line) => el('li', null, line)));
      els.area.hidden = false;
      build(0);
      makeFlight();
      els.area.classList.remove('enter');
      void els.area.offsetWidth;
      els.area.classList.add('enter');
      autoplay = !reduceMotion;
      schedule();
    },
    clear() {
      stop();
      roast = null;
      els.area.hidden = true;
      els.book.replaceChildren();
      els.flight.replaceChildren();
      els.transcript.replaceChildren();
    },
  };
}
