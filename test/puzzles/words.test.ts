import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATEGORIES, type Category } from '../../src/data/categories.ts';
import { isWord, wordsOfLength } from '../../src/data/dictionary.ts';
import { PHRASES } from '../../src/data/phrases.ts';
import { LADDER_WORDS, THEMES, WHEEL_WORDS } from '../../src/data/themes.ts';
import type { CipherContent } from '../../src/machines/content.ts';
import { ascending, groupsIn, isDifferent, must, range } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { isOnlySolution } from '../support/search.ts';
import { ALL_WAYS, squaresOf } from '../support/squares.ts';

const wordsAbout = (theme: string): string[] =>
  must(THEMES.find(({ name }) => name === theme)).words.map((word) => word.toUpperCase());
const sortedLetters = (word: string): string => [...word.toLowerCase()].toSorted().join('');

// ---- Secret codes ----

/** The dictionary starts at three letters. */
const SHORT_WORDS = 'A I AM AN AS AT BE BY DO GO HE IF IN IS IT ME MY NO OF ON OR SO TO UP US WE'.split(' ');
const wordsLike = ({ length }: { readonly length: number }): string[] =>
  length < 3
    ? SHORT_WORDS.filter((word) => word.length === length)
    : wordsOfLength(length).map((word) => word.toUpperCase());

/**
 * Every way to give each symbol its own letter so that all entries are words. The entry with the fewest fitting words
 * always goes first.
 */
function decode(
  { view: { names, shown }, answer }: CipherContent,
  entries: readonly (readonly number[])[],
  isForbidden: (symbol: number, letter: string) => boolean = () => false,
): string[][] {
  const solutions: string[][] = [];
  type Letters = readonly (string | null)[];
  /** The letters after filling in this word. Null if it does not fit. */
  const fill = (letters: Letters, entry: readonly number[], word: string): Letters | null => {
    const next = [...letters];
    for (const [i, symbol] of entry.entries()) {
      const letter = must(word[i]);
      if (next[symbol] === letter) continue;
      if (next[symbol] !== null || next.includes(letter) || isForbidden(symbol, letter)) return null;
      next[symbol] = letter;
    }
    return next;
  };
  interface Entry {
    readonly symbols: readonly number[];
    readonly words: readonly string[];
  }
  const search = (letters: Letters, todo: readonly Entry[]): void => {
    if (solutions.length > 1) return;
    const lists = todo.map(({ symbols, words }) => ({
      symbols,
      words: words.filter((word) => fill(letters, symbols, word)),
    }));
    const [first, ...others] = lists.toSorted((a, b) => a.words.length - b.words.length);
    if (!first) {
      solutions.push(letters.map((letter) => must(letter)));
      return;
    }
    for (const word of first.words) search(must(fill(letters, first.symbols, word)), others);
  };
  search(
    names.map((_, symbol) => (shown.some((other) => other === symbol) ? must(answer[symbol]) : null)),
    entries.map((symbols) => ({ symbols, words: wordsLike(symbols) })),
  );
  return solutions;
}

// ---- Pictures ----

interface Drawn {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly turn: number;
  readonly text: string;
}
const drawnTexts = (stage: string): Drawn[] =>
  [...stage.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map(([, style = '', text = '']) => {
    const [x, y, size] = groupsIn(style, /x="([^"]+)" y="([^"]+)" font-size="([^"]+)"/).map(Number);
    const turn = Number(/rotate\((-?\d+) /.exec(style)?.[1] ?? 0);
    return { x: must(x), y: must(y), size: must(size), turn, text: text.toLowerCase() };
  });
/** Does this picture show this phrase? "broken heart", for example, is a heart in two pieces. */
function shows(drawn: readonly Drawn[], phrase: string): boolean {
  const relation = /^(\w+) (over|under|in|beside) (?:the |a |my |spilt )?(\w+)$/.exec(phrase);
  const [first] = drawn;
  const together = drawn.map(({ text }) => text).join('');
  if (relation) {
    const [, a = '', how, b = ''] = relation;
    if (how === 'in')
      return drawn.length === 3 && drawn[1]?.text === a && `${first?.text}${drawn[2]?.text}` === b;
    const [one, two] = [a, b].map((word) => drawn.find(({ text }) => text === word));
    if (!one || !two || drawn.length !== 2) return false;
    return how === 'over' ? one.y < two.y : how === 'under' ? one.y > two.y : one.y === two.y;
  }
  const [start = '', end] = phrase.split(' ');
  const [how, word] =
    end === undefined
      ? ['back', phrase.replace(/back$/, '')]
      : /^(big|small|double|split|broken|top|bottom)$/.test(start)
        ? [start === 'broken' ? 'split' : start, end]
        : [end, start];
  const isPlain = drawn.length === 1 && first?.text === word && first.turn === 0;
  switch (how) {
    case 'big':
      return isPlain && first.size > 35;
    case 'small':
      return isPlain && first.size < 10;
    case 'top':
      return isPlain && first.y < 25;
    case 'bottom':
      return isPlain && first.y > 100;
    case 'up':
      return drawn.length === 1 && first?.text === word && first.turn === -90;
    case 'back':
      return drawn.length === 1 && first?.text === [...word].toReversed().join('');
    case 'double':
      return drawn.length === 2 && drawn.every(({ text }) => text === word);
    case 'split':
      return drawn.length === 2 && together === word && drawn.every(({ turn }) => turn !== 0);
    case 'down':
      return (
        together === word &&
        drawn.every(({ text, y }, i) => text.length === 1 && y > (drawn[i - 1]?.y ?? -Infinity))
      );
    default:
      return assert.fail(`nobody knows how to draw “${phrase}”`);
  }
}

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

  codeword: on('cipher', (content) => {
    const { view, answer } = content;
    assert.ok(view.layout === 'grid');
    const grid = squaresOf(view);
    const { cells, names } = view;
    // Read the words off the grid the way a player would: every run of two or more filled squares.
    const runs = grid.list
      .flatMap((i) =>
        [[1, 0] as const, [0, 1] as const].flatMap(([dx, dy]) => {
          const before = grid.at((i % view.width) - dx, Math.floor(i / view.width) - dy);
          const isStart = cells[i] !== null && (before === undefined || cells[before] === null);
          if (!isStart) return [];
          const line = [i, ...grid.look(i, dx, dy)].map((j) => cells[j] ?? null);
          const end = line.indexOf(null);
          return [line.slice(0, end < 0 ? line.length : end).map((symbol) => must(symbol))];
        }),
      )
      .filter((run) => run.length > 1);
    const spelled = runs.map((run) => run.map((symbol) => answer[symbol]).join(''));
    assert.deepEqual(
      spelled.filter((word) => !isWord(word.toLowerCase())),
      [],
      'every run spells a word',
    );
    assert.deepEqual([...new Set(runs.flat())].toSorted(ascending), range(names.length));
    isOnlySolution(decode(content, runs), answer);
  }),

  cryptogram: on('cipher', (content) => {
    const { view, answer } = content;
    assert.ok(view.layout === 'text');
    const { words, names } = view;
    const phrase = words.map((word) => word.map((symbol) => answer[symbol]).join('')).join(' ');
    assert.ok(PHRASES.includes(phrase.toLowerCase()), `“${phrase}” is one of the sayings`);
    assert.ok(
      names.every((name, symbol) => name !== answer[symbol]),
      'no letter stands for itself',
    );
    // The dictionary stops at nine letters, so longer words are of no help.
    const known = words.filter((word) => word.length < 10);
    isOnlySolution(
      decode(content, known, (symbol, letter) => names[symbol] === letter),
      answer,
    );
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

  rebus: on('choice', ({ view: { stage, options }, answer }) => {
    const drawn = drawnTexts(stage);
    const fitting = options.flatMap(({ html }, i) => (shows(drawn, html) ? [i] : []));
    assert.deepEqual(fitting, [answer], 'the picture shows one of the phrases, and only that one');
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
