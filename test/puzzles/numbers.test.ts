import assert from 'node:assert/strict';
import type { NumbersContent } from '../../src/machines/content.ts';
import { ascending, isDifferent, must, range, sum, upTo } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import {
  type Domains,
  type Tie,
  type Values,
  combinations,
  isOnlySolution,
  solutionsOf,
  solutionsWithTies,
} from '../support/search.ts';
import { type Squares, squaresOf } from '../support/squares.ts';

type View = NumbersContent['view'];

/** The printed number of a square, or everything that could go there. */
const domainsOf = ({ given, max, width, height }: View): Domains =>
  range(width * height).map((i) => {
    const printed = given?.[i] ?? null;
    return printed === null ? upTo(max) : [Number(printed)];
  });
/** Is the number in this square also in one of the others? */
const repeats = (values: Values, square: number, others: readonly number[]): boolean =>
  others.some((other) => other !== square && values[other] === values[square]);
const linesOf = (grid: Squares, size: number): (readonly number[])[] =>
  range(size).flatMap((n) => [grid.row(n * size), grid.column(n)]);

/** Can different digits still make up the missing part of this sum? */
function isSumPossible(total: number, have: Values): boolean {
  const used = have.filter((value) => value !== null);
  if (!isDifferent(used)) return false;
  const [gaps, missing] = [have.length - used.length, total - sum(used)];
  const free = upTo(9).filter((digit) => !used.includes(digit));
  if (gaps === 0) return missing === 0;
  return free.length >= gaps && missing >= sum(free.slice(0, gaps)) && missing <= sum(free.slice(-gaps));
}

// ---- Sudoku ----

const nine = squaresOf({ width: 9, height: 9 });
const boxOf = (i: number): number[] =>
  nine.list.filter(
    (j) => Math.floor(i / 27) === Math.floor(j / 27) && Math.floor((i % 9) / 3) === Math.floor((j % 9) / 3),
  );
const boxes = [0, 3, 6, 27, 30, 33, 54, 57, 60].map(boxOf);
const diagonals = [
  nine.list.filter((i) => i % 10 === 0),
  nine.list.filter((i) => i % 8 === 0 && i > 0 && i < 80),
];
/** Every square with all the squares that must not hold the same digit. */
const sudokuPeers = nine.list.map((i) => [...new Set([...nine.row(i), ...nine.column(i), ...boxOf(i)])]);
const sudokuXPeers = sudokuPeers.map((peers, i) => [
  ...peers,
  ...diagonals.filter((line) => line.includes(i)).flat(),
]);
const sudoku = (peers: readonly (readonly number[])[]) =>
  on('numbers', ({ view, answer }) => {
    const broken = (values: Values, i: number): boolean => repeats(values, i, must(peers[i]));
    isOnlySolution(solutionsOf(domainsOf(view), { broken }), answer);
  });

checkFamily('numbers', {
  sudoku: sudoku(sudokuPeers),
  'sudoku-x': sudoku(sudokuXPeers),

  'killer-sudoku': on('numbers', ({ view, answer }) => {
    const [cages, totals] = [must(view.cages), must(view.tags)];
    assert.deepEqual(cages.flat().toSorted(ascending), nine.list, 'cages cover all');
    assert.equal(Object.keys(totals).length, cages.length, 'one total for every cage');
    const ties = cages.map((cells): Tie => {
      const total = Number(must(totals[must(cells[0])]));
      const isAllowed = (digits: readonly number[]): boolean =>
        isSumPossible(total, [...digits, ...range(cells.length - digits.length).map(() => null)]);
      return { cells, allowed: combinations(upTo(9), cells.length, isAllowed) };
    });
    isOnlySolution(solutionsWithTies(domainsOf(view), [...linesOf(nine, 9), ...boxes], ties), answer);
  }),
});
