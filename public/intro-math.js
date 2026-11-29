const pct = (n) => `${+n.toFixed(2)}%`;
const round1 = (n) => Math.round(n * 10) / 10;

export function makeSeam(steps = 24, rand = Math.random, amp = 3.5) {
  const seam = [];
  for (let i = 0; i <= steps; i++) {
    const y = (i / steps) * 100;
    const x = i === 0 || i === steps ? 50 : 50 + (rand() * 2 - 1) * amp;
    seam.push({ x, y });
  }
  return seam;
}

export function halfPolygon(seam, side) {
  const edge = seam.map((p) => `${pct(p.x)} ${pct(p.y)}`).join(', ');
  return side === 'left' ? `polygon(0% 0%, ${edge}, 0% 100%)` : `polygon(${edge}, 100% 100%, 100% 0%)`;
}

export function paperSeam(seam, side, rand = Math.random, min = 0.5, max = 1.6) {
  const dir = side === 'left' ? 1 : -1;
  return seam.map((p) => ({ x: p.x + dir * (min + rand() * (max - min)), y: p.y }));
}

export function seamXAt(seam, y) {
  if (y <= seam[0].y) return seam[0].x;
  for (let i = 1; i < seam.length; i++) {
    const a = seam[i - 1];
    const b = seam[i];
    if (y <= b.y) return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y));
  }
  return seam[seam.length - 1].x;
}

export function crackPaths(seam, originY, width, height) {
  const px = (p) => `${round1((p.x / 100) * width)} ${round1((p.y / 100) * height)}`;
  const start = `M${px({ x: seamXAt(seam, originY), y: originY })}`;
  const above = seam.filter((p) => p.y < originY).reverse();
  const below = seam.filter((p) => p.y > originY);
  return {
    up: start + above.map((p) => ` L${px(p)}`).join(''),
    down: start + below.map((p) => ` L${px(p)}`).join(''),
  };
}

export function crumbFlight(side, power = 1, rand = Math.random) {
  const dir = side === 'left' ? -1 : 1;
  return {
    dx: dir * (40 + rand() * 160) * power,
    up: (30 + rand() * 100) * power,
    fall: 140 + rand() * 260,
    rot: (rand() * 2 - 1) * 540,
    size: 4 + rand() * 8,
    duration: 700 + rand() * 600,
  };
}
