import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWord } from '../../src/data/dictionary.ts';
import { PHRASES } from '../../src/data/phrases.ts';
import { LADDER_WORDS, THEMES, WHEEL_WORDS } from '../../src/data/themes.ts';
import { isDifferent, must } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { ALL_WAYS, squaresOf } from '../support/squares.ts';

const wordsAbout = (theme: string): string[] =>
  must(THEMES.find(({ name }) => name === theme)).words.map((word) => word.toUpperCase());

checkFamily('words', {
  'word-search': on('search', ({ view, answer }) => {
    const grid = squaresOf(view);
    const { letters, words, theme } = view;
    assert.ok(isDifferent(words) && words.every((word) => wordsAbout(theme).includes(word)));
    for (const word of words) {
      const found = grid.list
        .flatMap((i) => ALL_WAYS.map(([dx, dy]) => [i, ...grid.look(i, dx, dy)].slice(0, word.length)))
        .filter((cells) => cells.map((i) => letters[i]).join('') === word);
      assert.equal(found.length, 1, `${word} is in the grid exactly once`);
      assert.deepEqual(answer.find((entry) => entry.word === word)?.cells, found[0]);
    }
  }),
});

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
