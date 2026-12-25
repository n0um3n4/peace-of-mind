import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWord } from '../../src/data/dictionary.ts';
import { PHRASES } from '../../src/data/phrases.ts';
import { LADDER_WORDS, THEMES, WHEEL_WORDS } from '../../src/data/themes.ts';
import { isDifferent } from '../support/basics.ts';

// ---- The lists that the puzzles draw from ----

test('the word lists are clean', () => {
  for (const { name, words } of THEMES) {
    assert.ok(isDifferent(words), `${name} has no doubles`);
    for (const word of words) assert.match(word, /^[a-z]{4,}$/);
  }
  assert.ok(isDifferent(PHRASES));
  for (const phrase of PHRASES) assert.match(phrase, /^[a-z]+( [a-z]+)+$/);
  assert.ok(WHEEL_WORDS.every((word) => word.length === 9 && isWord(word)));
  assert.ok(LADDER_WORDS[3].every((word) => word.length === 3 && isWord(word)));
  assert.ok(LADDER_WORDS[4].every((word) => word.length === 4 && isWord(word)));
});
