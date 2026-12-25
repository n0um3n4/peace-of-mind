import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATEGORIES, type Category } from '../../src/data/categories.ts';
import { isWord, wordsOfLength } from '../../src/data/dictionary.ts';
import { PHRASES } from '../../src/data/phrases.ts';
import { LADDER_WORDS, THEMES, WHEEL_WORDS } from '../../src/data/themes.ts';
import { groupsIn, isDifferent, must } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { ALL_WAYS, squaresOf } from '../support/squares.ts';

const wordsAbout = (theme: string): string[] =>
  must(THEMES.find(({ name }) => name === theme)).words.map((word) => word.toUpperCase());
const sortedLetters = (word: string): string => [...word.toLowerCase()].toSorted().join('');

// ---- Pictures ----

const spelling = (words: 'any theme' | 'wheel') =>
  on('spelling', ({ view: { letters, note }, answer }) => {
    assert.equal(sortedLetters(letters.join('')), sortedLetters(answer));
    assert.notEqual(letters.join(''), answer, 'the letters are mixed up');
    const anagrams = wordsOfLength(answer.length).filter(
      (word) => sortedLetters(word) === sortedLetters(answer),
    );
    assert.deepEqual(anagrams, [answer.toLowerCase()], 'the letters make only one word');
    if (words === 'wheel') assert.ok(WHEEL_WORDS.includes(answer.toLowerCase()));
    else assert.ok(wordsAbout(must(groupsIn(note, /^Theme: (.*)$/)[0])).includes(answer));
    const start = /starts with ([A-Z]+)\.$/.exec(note)?.[1];
    assert.ok(start === undefined || answer.startsWith(start));
  });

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

  'word-maze': on('maze', ({ view, answer: { word, cells } }) => {
    const grid = squaresOf(view);
    const tracesOf = (target: string): number[][] =>
      Array.from(target.slice(1)).reduce(
        (paths, letter) =>
          paths.flatMap((path) =>
            grid
              .sides(must(path.at(-1)))
              .filter((i) => view.letters[i] === letter && !path.includes(i))
              .map((i) => [...path, i]),
          ),
        grid.list.filter((i) => view.letters[i] === target[0]).map((i) => [i]),
      );
    assert.equal(word.length, view.length);
    assert.deepEqual(tracesOf(word), [cells], 'there is one way to trace the word');
    const sameLength = wordsAbout(view.theme).filter((other) => other.length === word.length);
    assert.ok(sameLength.includes(word));
    const others = sameLength.filter((other) => other !== word && tracesOf(other).length > 0);
    assert.deepEqual(others, [], 'no other word of the theme can be traced');
  }),

  'word-ladder': on('ladder', ({ view: { rungs }, answer }) => {
    const changes = (a: string, b: string): number => [...a].filter((letter, i) => letter !== b[i]).length;
    assert.ok(answer.every((word) => isWord(word.toLowerCase()) && word.length === answer[0]?.length));
    assert.ok(rungs.every((text, i) => text === null || text === answer[i]));
    assert.ok(rungs[0] && rungs.at(-1) && rungs.includes(null), 'both ends are printed, but not everything');
    answer.forEach((word, i) => {
      answer.slice(i + 1).forEach((later, n) => {
        assert.equal(changes(word, later) === 1, n === 0, 'one letter per rung, and no rung can be skipped');
      });
    });
  }),

  'word-scramble': spelling('any theme'),
  'word-wheel': spelling('wheel'),

  grouping: on('groups', ({ view: { words, size }, answer }) => {
    assert.ok(words.length === 16 && isDifferent(words));
    assert.deepEqual(answer.flatMap((group) => group.words).toSorted(), words.toSorted());
    for (const { name, words: members } of answer) {
      const category = must(CATEGORIES.find((other) => other.name === name));
      assert.equal(members.length, size);
      assert.ok(members.every((word) => category.words.includes(word)));
    }
  }),
});

// ---- The lists that the puzzles draw from ----

test('no word fits into two groups', () => {
  const words = CATEGORIES.flatMap((category) =>
    category.words.map((word) => ({ word: word.toLowerCase(), category })),
  );
  assert.ok(isDifferent(words.map(({ word }) => word)));
  const strangers = (category: Category): string[] =>
    words.filter((entry) => entry.category !== category).map(({ word }) => word);
  for (const category of CATEGORIES) {
    assert.ok(category.words.length >= 4);
    if (!category.joins) continue;
    const [before, after] = category.joins;
    const intruders = strangers(category).filter((word) => isWord(before + word + after));
    assert.deepEqual(intruders, [], `these would also fit “${category.name}”`);
  }
  const holdsOnly = (name: string, isMember: (word: string) => boolean): void => {
    const category = must(CATEGORIES.find((other) => other.name === name));
    assert.ok(
      category.words.every((word) => isMember(word.toLowerCase())),
      `every word fits “${name}”`,
    );
    assert.deepEqual(strangers(category).filter(isMember), [], `no other word fits “${name}”`);
  };
  holdsOnly('Same backwards', (word) => word === [...word].toReversed().join(''));
  holdsOnly('Hides a number', (word) => /one|two|three|four|five|six|seven|eight|nine|ten/.test(word));
  holdsOnly('Starts with a silent letter', (word) => /^(gn|kn|wr|ps|hour|honest|honor|heir)/.test(word));
});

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
