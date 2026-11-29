import { makeSeam, halfPolygon, paperSeam, seamXAt, crackPaths, crumbFlight } from './intro-math.js';

const intro = document.getElementById('intro');
const root = document.documentElement;
const ART = ['/public/board.webp', '/public/drumstick.webp', '/public/turkey-body.webp',
  '/public/hand-l.webp', '/public/hand-r.webp', '/public/sleeve-l.webp', '/public/sleeve-r.webp'];
const CRUMB_COLORS = ['#3a1004', '#62210a', '#8a3614', '#b0521f', '#c86a2a'];
const TIMES = { tugs: [1380, 1680, 1980], rip: 2350, end: 3450 };

if (intro) start();

function start() {
  const timers = [];
  let finished = false;

  const clearPageClasses = () => root.classList.remove('intro-on', 'intro-reveal');
  const finish = (skipped) => {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    document.removeEventListener('keydown', onKey);
    intro.remove();
    if (skipped) clearPageClasses();
    else setTimeout(clearPageClasses, 900);
  };
  function onKey(e) {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') finish(true);
  }
  intro.addEventListener('click', () => finish(true));
  document.addEventListener('keydown', onKey);

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return finish(true);

  buildScene();
  root.classList.add('intro-on');
  const seam = makeSeam();
  cutHalves(seam);

  whenArtReady(1500).then(() => requestAnimationFrame(() => {
    if (finished) return;
    const geo = measure();
    drawCrack(seam, geo.splitAtPct);
    intro.classList.add('play');
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    TIMES.tugs.forEach((ms, i) => at(ms, () => spray(seam, 3 + i * 2, geo.splitY - 10, geo.splitY + 30, 0.45 + i * 0.2)));
    at(TIMES.rip, () => {
      intro.classList.add('rip');
      root.classList.add('intro-reveal');
      spray(seam, 30, geo.birdTop, geo.birdBottom, 1.3);
      puffs(seam, 6, geo.birdTop, geo.birdBottom);
    });
    at(TIMES.end, () => finish(false));
  }));
}

function buildScene() {
  const tpl = document.getElementById('hands-tpl');
  const uncleMode = /[?&]intro=uncle\b/.test(location.search);
  for (const clip of intro.querySelectorAll('.clip')) {
    if (uncleMode || !tpl) clip.innerHTML = '<svg class="scene tall" viewBox="0 0 400 400"><use href="#uncle-scene"/></svg>';
    else clip.append(tpl.content.cloneNode(true));
  }
}

function cutHalves(seam) {
  for (const side of ['left', 'right']) {
    intro.querySelector(`.${side} .clip`).style.clipPath = halfPolygon(seam, side);
    intro.querySelector(`.${side} .paper`).style.clipPath = halfPolygon(paperSeam(seam, side), side);
  }
}

function measure() {
  const r = intro.querySelector('.clip .scene').getBoundingClientRect();
  const unit = r.height / 450;
  const splitY = r.top + 165 * unit;
  return {
    splitY,
    splitAtPct: Math.min(95, Math.max(5, (splitY / innerHeight) * 100)),
    birdTop: r.top + 150 * unit,
    birdBottom: r.top + 400 * unit,
  };
}

function drawCrack(seam, originPct) {
  const { up, down } = crackPaths(seam, originPct, innerWidth, innerHeight);
  for (const svg of intro.querySelectorAll('.crack')) {
    svg.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
    svg.querySelector('.up').setAttribute('d', up);
    svg.querySelector('.down').setAttribute('d', down);
  }
}

function whenArtReady(ms) {
  const loads = ART.map((src) => {
    const img = new Image();
    img.src = src;
    return img.decode().catch(() => {});
  });
  return Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, ms))]);
}

function spray(seam, count, yMin, yMax, power) {
  const box = intro.querySelector('.crumbs');
  for (let i = 0; i < count; i++) {
    const y = yMin + Math.random() * (yMax - yMin);
    const x = (seamXAt(seam, (y / innerHeight) * 100) / 100) * innerWidth;
    const f = crumbFlight(Math.random() < 0.5 ? 'left' : 'right', power);
    const el = document.createElement('span');
    el.className = 'crumb';
    Object.assign(el.style, {
      left: `${x}px`, top: `${y}px`, width: `${f.size}px`, height: `${f.size * 0.8}px`,
      background: CRUMB_COLORS[Math.floor(Math.random() * CRUMB_COLORS.length)],
    });
    box.append(el);
    el.animate([
      { transform: 'translate(-50%, -50%)', opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: `translate(calc(-50% + ${f.dx * 0.55}px), calc(-50% - ${f.up}px)) rotate(${f.rot / 2}deg)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(calc(-50% + ${f.dx}px), calc(-50% + ${f.fall}px)) rotate(${f.rot}deg)`, opacity: 0 },
    ], { duration: f.duration, fill: 'forwards' }).onfinish = () => el.remove();
  }
}

function puffs(seam, count, yMin, yMax) {
  const box = intro.querySelector('.crumbs');
  for (let i = 0; i < count; i++) {
    const y = yMin + ((i + Math.random()) / count) * (yMax - yMin);
    const x = (seamXAt(seam, (y / innerHeight) * 100) / 100) * innerWidth;
    const size = 50 + Math.random() * 60;
    const el = document.createElement('span');
    el.className = 'puff';
    Object.assign(el.style, { left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px` });
    box.append(el);
    el.animate([
      { transform: 'scale(.3)', opacity: 0.7 },
      { transform: `translate(${(Math.random() - 0.5) * 40}px, ${-60 - Math.random() * 60}px) scale(1.6)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => el.remove();
  }
}
