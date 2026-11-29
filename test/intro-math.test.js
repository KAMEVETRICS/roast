import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSeam, halfPolygon, paperSeam, seamXAt, crackPaths, crumbFlight } from '../public/intro-math.js';

function seq(...values) {
  let i = 0;
  return () => values[i++ % values.length];
}

test('seam runs top to bottom, pinned to the middle at both ends, jagged within the amplitude', () => {
  const seam = makeSeam(10, seq(0, 1, 0.5, 0.25, 0.75), 3.5);
  assert.equal(seam.length, 11);
  assert.deepEqual(seam[0], { x: 50, y: 0 });
  assert.deepEqual(seam[10], { x: 50, y: 100 });
  for (let i = 1; i < seam.length; i++) assert.ok(seam[i].y > seam[i - 1].y);
  for (const p of seam) assert.ok(p.x >= 46.5 && p.x <= 53.5, `x ${p.x}`);
  assert.equal(seam[1].x, 46.5);
  assert.equal(seam[2].x, 53.5);
});

test('half polygons cut the screen along the seam', () => {
  const seam = [{ x: 50, y: 0 }, { x: 52.5, y: 50 }, { x: 50, y: 100 }];
  assert.equal(halfPolygon(seam, 'left'), 'polygon(0% 0%, 50% 0%, 52.5% 50%, 50% 100%, 0% 100%)');
  assert.equal(halfPolygon(seam, 'right'), 'polygon(50% 0%, 52.5% 50%, 50% 100%, 100% 100%, 100% 0%)');
});

test('paper edge sticks out past the seam toward the other half, by a ragged amount', () => {
  const seam = makeSeam(8, seq(0.3, 0.7));
  const left = paperSeam(seam, 'left', seq(0, 1));
  const right = paperSeam(seam, 'right', seq(0, 1));
  seam.forEach((p, i) => {
    assert.equal(left[i].y, p.y);
    assert.ok(left[i].x - p.x >= 0.5 && left[i].x - p.x <= 1.6 + 1e-9, `left ${left[i].x - p.x}`);
    assert.ok(p.x - right[i].x >= 0.5 && p.x - right[i].x <= 1.6 + 1e-9, `right ${p.x - right[i].x}`);
  });
});

test('seamXAt interpolates between points and clamps at the ends', () => {
  const seam = [{ x: 50, y: 0 }, { x: 54, y: 50 }, { x: 50, y: 100 }];
  assert.equal(seamXAt(seam, 25), 52);
  assert.equal(seamXAt(seam, 50), 54);
  assert.equal(seamXAt(seam, 75), 52);
  assert.equal(seamXAt(seam, -10), 50);
  assert.equal(seamXAt(seam, 120), 50);
});

test('crack paths start where the turkey splits and run to the top and the bottom, in pixels', () => {
  const seam = [{ x: 50, y: 0 }, { x: 54, y: 50 }, { x: 50, y: 100 }];
  const { up, down } = crackPaths(seam, 25, 1000, 800);
  assert.equal(up, 'M520 200 L500 0');
  assert.equal(down, 'M520 200 L540 400 L500 800');
});

test('crumbs fly toward their side, further with more power', () => {
  const r = () => 0.5;
  assert.ok(crumbFlight('left', 1, r).dx < 0);
  assert.ok(crumbFlight('right', 1, r).dx > 0);
  assert.ok(Math.abs(crumbFlight('right', 2, r).dx) > Math.abs(crumbFlight('right', 1, r).dx));
  const f = crumbFlight('left', 1, r);
  for (const k of ['up', 'fall', 'size', 'duration']) assert.ok(f[k] > 0, k);
});
