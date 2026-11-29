import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFlavorPicker, PERSONAS, RIVALS, MOVES, METAPHORS } from '../src/flavor.js';

test('a flavor has a kind of uncle, a comparison person, three different moves and platform metaphors', () => {
  const f = createFlavorPicker()({ platform: 'tiktok' });
  assert.ok(PERSONAS.some((p) => p.name === f.persona.name));
  assert.ok(RIVALS.some((r) => r.who === f.rival.who));
  assert.equal(f.moves.length, 3);
  assert.equal(new Set(f.moves).size, 3);
  for (const m of f.moves) assert.ok(MOVES.includes(m));
  assert.equal(f.metaphors.length, 3);
  for (const m of f.metaphors) assert.ok(METAPHORS.tiktok.includes(m));
  assert.ok(f.opener && f.closer);
});

test('the same comparison person and kind of uncle are not used again for the next few roasts', () => {
  const pick = createFlavorPicker(Math.random, { remember: 4 });
  const rivals = [];
  const personas = [];
  for (let i = 0; i < 30; i++) {
    const f = pick({ platform: 'instagram' });
    rivals.push(f.rival.name);
    personas.push(f.persona.name);
  }
  for (let i = 1; i < 30; i++) {
    const lastFew = rivals.slice(Math.max(0, i - 4), i);
    assert.ok(!lastFew.includes(rivals[i]), `rival ${rivals[i]} repeated within 4 roasts`);
    const lastPersonas = personas.slice(Math.max(0, i - 4), i);
    assert.ok(!lastPersonas.includes(personas[i]), `persona ${personas[i]} repeated within 4 roasts`);
  }
  assert.ok(new Set(rivals).size >= 6, 'plenty of different comparison people');
});

test('a second visit to the same profile gets a different uncle and comparison person than the last one', () => {
  for (let i = 0; i < 20; i++) {
    const lastVisit = { persona: PERSONAS[0].name, rival: RIVALS[0].name };
    const f = createFlavorPicker()({ platform: 'x', lastVisit });
    assert.notEqual(f.persona.name, PERSONAS[0].name);
    assert.notEqual(f.rival.name, RIVALS[0].name);
  }
});

test('a picker with a fixed random source is repeatable (for tests elsewhere)', () => {
  const seq = () => { let i = 0; return () => [0.1, 0.5, 0.9, 0.3, 0.7][i++ % 5]; };
  const a = createFlavorPicker(seq())({ platform: 'web' });
  const b = createFlavorPicker(seq())({ platform: 'web' });
  assert.deepEqual(a, b);
});
