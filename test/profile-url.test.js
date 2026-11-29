import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProfileUrl } from '../src/profile-url.js';

test('accepts full, bare, repo-path and @ forms', () => {
  assert.equal(parseProfileUrl('https://github.com/torvalds'), 'torvalds');
  assert.equal(parseProfileUrl('github.com/torvalds/'), 'torvalds');
  assert.equal(parseProfileUrl('https://github.com/torvalds/linux'), 'torvalds');
  assert.equal(parseProfileUrl('@torvalds'), 'torvalds');
  assert.equal(parseProfileUrl('torvalds'), 'torvalds');
  assert.equal(parseProfileUrl('  https://www.github.com/Some-User?tab=repositories '), 'Some-User');
});

test('rejects non-GitHub, empty, reserved and invalid input', () => {
  for (const bad of ['https://gitlab.com/x', '', 'https://github.com/', 'https://github.com/settings', 'bad name!', '-x', 'a--b']) {
    assert.equal(parseProfileUrl(bad), null, bad);
  }
});
