// Makes puzzles of one family and asks everything that has to be true of them.
//
//   npm test                    a few puzzles of every kind and level
//   SEEDS=40 npm test           a thorough run
//   SEED=k3v9xq2 node --test --test-name-pattern=zebra "test/puzzles/*.test.ts"
//                               the puzzle from a link, on all three levels
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { LEVELS } from '../../src/core/level.ts';
import { createRng } from '../../src/core/random.ts';
import type { BoardName, Contents, Setup } from '../../src/machines/content.ts';
import { linkTo } from '../../src/page/address.ts';
import { type FAMILIES, readPuzzleId } from '../../src/puzzles/catalog.ts';
import { type Puzzle, makePuzzle } from '../../src/puzzles/make.ts';
import { must, upTo } from './basics.ts';
import { obeysTheLaws } from './laws.ts';
import { withMachine } from './machines.ts';
import { spoil } from './spoil.ts';

const { SEED, SEEDS = '6', SEED_PREFIX = 'test' } = process.env;
const seeds = SEED === undefined ? upTo(Number(SEEDS)).map((n) => `${SEED_PREFIX}${n}`) : [SEED];
/** In milliseconds, and far more than any puzzle needs, so that a busy computer does not fail the test. */
const SLOWEST = 8000;

/** Looks at a puzzle without trusting it, and throws if something is wrong with it. */
type Check = (setup: Setup) => void;

const usesBoard = <Board extends BoardName>(setup: Setup, board: Board): setup is Setup & Setup<Board> =>
  setup.board === board;
/** A check for puzzles on one kind of board. */
export const on =
  <Board extends BoardName>(board: Board, check: (content: Contents[Board]) => void): Check =>
  (setup) => {
    assert.ok(usesBoard(setup, board), `is played on the ${board} board`);
    check(setup.content);
  };

/** Things that only appear in a text when something went wrong while putting it together. */
const BROKEN_TEXT = /undefined|NaN|\[object|null|Infinity|function|=>|\$\{/;

function isPresentable(puzzle: Puzzle): void {
  const { rules, made, content } = puzzle;
  assert.deepEqual(structuredClone(puzzle), puzzle, 'can be sent from the worker to the page');
  assert.ok(rules.length > 0 && rules.every((rule) => rule.length > 10), 'has rules');
  assert.ok(made.length > 60, 'says how it was made');
  const texts = [...rules, made];
  if ('steps' in content) texts.push(...content.steps.map(({ text }) => text));
  if ('explain' in content) {
    const { options, prompt } = content.view;
    const rightOnes = options.flatMap(({ why }, i) => (why === 'Correct.' ? [i] : []));
    assert.ok(options.length >= 4 && prompt && content.explain.length > 0, 'is a complete question');
    assert.equal(new Set(options.map(({ html }) => html)).size, options.length, 'all options differ');
    assert.deepEqual(rightOnes, [content.answer], 'one option is right, the others say what is wrong');
    texts.push(...content.explain, ...options.flatMap(({ html, why }) => [html, why]));
  }
  for (const text of texts) assert.doesNotMatch(text, BROKEN_TEXT);
}

type Family = (typeof FAMILIES)[number];
type IdsIn<Name extends Family['id']> = Extract<Family, { readonly id: Name }>['puzzles'][number]['id'];

/** Asks for a check for every puzzle of the family. Leave one out, and it does not compile. */
export function checkFamily<Name extends Family['id']>(
  name: Name,
  checks: Readonly<Record<IdsIn<Name>, Check>>,
): void {
  for (const [key, check] of Object.entries<Check>(checks)) {
    const id = must(readPuzzleId(key));
    describe(`${name}: ${id}`, () => {
      for (const level of LEVELS) {
        test(`${id}, ${level}`, async () => {
          for (const [n, seed] of seeds.entries()) {
            const code = { id, level, seed };
            try {
              const began = performance.now();
              const puzzle = await makePuzzle(code);
              assert.ok(performance.now() - began < SLOWEST, 'is made in reasonable time');
              isPresentable(puzzle);
              check(puzzle);
              withMachine(puzzle, obeysTheLaws);
              if (n > 0) continue;
              assert.deepEqual(await makePuzzle(code), puzzle, 'the same code makes the same puzzle');
              const spoiled = spoil(puzzle, createRng(seed));
              assert.throws(() => check(spoiled), 'the checker notices when something is wrong');
            } catch (error) {
              throw new Error(`Look at ${linkTo(code)}`, { cause: error });
            }
          }
        });
      }
    });
  }
}
