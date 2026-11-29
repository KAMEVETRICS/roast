import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookLayout, positions, visibleAt } from '../public/book.js';

test('spread: two pages per leaf, front then back, like a real book', () => {
  assert.deepEqual(bookLayout(3, 'spread'), [
    { front: 0, back: 1 },
    { front: 2, back: 3 },
    { front: 4, back: null },
  ]);
  assert.deepEqual(bookLayout(4, 'spread'), [
    { front: 0, back: 1 },
    { front: 2, back: 3 },
    { front: 4, back: 5 },
  ]);
});

test('single: one page per leaf, nothing printed on the back', () => {
  assert.deepEqual(bookLayout(2, 'single'), [
    { front: 0, back: null },
    { front: 1, back: null },
    { front: 2, back: null },
    { front: 3, back: null },
  ]);
});

test('how many turns there are: the book stops on "The end", never on a blank page', () => {
  assert.equal(positions(bookLayout(3, 'spread'), 'spread'), 3);
  assert.equal(positions(bookLayout(4, 'spread'), 'spread'), 4);
  assert.equal(positions(bookLayout(3, 'single'), 'single'), 5);
});

test('what is on show after a number of turns', () => {
  const spread = bookLayout(3, 'spread');
  assert.deepEqual(visibleAt(spread, 'spread', 0), { left: null, right: 0 });
  assert.deepEqual(visibleAt(spread, 'spread', 1), { left: 1, right: 2 });
  assert.deepEqual(visibleAt(spread, 'spread', 2), { left: 3, right: 4 });
  assert.deepEqual(visibleAt(bookLayout(4, 'spread'), 'spread', 3), { left: 5, right: null });
  const single = bookLayout(3, 'single');
  assert.deepEqual(visibleAt(single, 'single', 2), { left: null, right: 2 });
});
