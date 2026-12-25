import assert from 'node:assert/strict';
import type { NumbersContent } from '../../src/machines/content.ts';
import { ascending, groupsIn, isDifferent, must, range, sum, upTo } from '../support/basics.ts';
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

// ---- Calculations ----

/** Can the numbers in this cage still make what its label says, such as "12×"? */
function fitsLabel(label: string, have: Values, max: number): boolean {
  const [target, sign = ''] = groupsIn(label, /^(\d+)(.?)$/);
  const goal = Number(target);
  const known = have.filter((value) => value !== null).toSorted(ascending);
  const gaps = have.length - known.length;
  const [low = 0, high = 0] = known;
  switch (sign) {
    case '−':
      return gaps > 0 || high - low === goal;
    case '÷':
      return gaps > 0 || high === low * goal;
    case '×': {
      const product = known.reduce((a, b) => a * b, 1);
      return gaps > 0 ? goal % product === 0 && product * max ** gaps >= goal : product === goal;
    }
    default: {
      const total = sum(known);
      return gaps > 0 ? total + gaps <= goal && total + gaps * max >= goal : total === goal;
    }
  }
}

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

  calcudoku: on('numbers', ({ view, answer }) => {
    const grid = squaresOf(view);
    const regions = must(view.regions);
    const cages = Object.entries(must(view.tags)).map(([first, label]) => ({
      label,
      cells: grid.list.filter((i) => regions[i] === regions[Number(first)]),
    }));
    assert.equal(sum(cages.map(({ cells }) => cells.length)), grid.list.length, 'one label for every cage');
    const cageOf = grid.list.map((i) => must(cages.find(({ cells }) => cells.includes(i))));
    const broken = (values: Values, i: number): boolean => {
      const { label, cells } = must(cageOf[i]);
      const have = cells.map((cell) => values[cell] ?? null);
      return repeats(values, i, [...grid.row(i), ...grid.column(i)]) || !fitsLabel(label, have, view.max);
    };
    isOnlySolution(solutionsOf(domainsOf(view), { broken }), answer);
  }),

  futoshiki: on('numbers', ({ view, answer }) => {
    const ties = must(view.signs).map(({ small, large }) => ({
      cells: [small, large],
      allowed: combinations(upTo(view.max), 2, ([a = 0, b = Infinity]) => a < b),
    }));
    const lines = linesOf(squaresOf(view), view.width);
    isOnlySolution(solutionsWithTies(domainsOf(view), lines, ties), answer);
  }),

  suguru: on('numbers', ({ view, answer }) => {
    const grid = squaresOf(view);
    const regions = must(view.regions);
    const mates = grid.list.map((i) => grid.list.filter((j) => regions[j] === regions[i]));
    // A region of four squares holds the numbers 1 to 4.
    const domains = domainsOf(view).map((domain, i) =>
      domain.filter((value) => value <= must(mates[i]).length),
    );
    const broken = (values: Values, i: number): boolean =>
      repeats(values, i, [...must(mates[i]), ...grid.around(i)]);
    isOnlySolution(solutionsOf(domains, { broken }), answer);
  }),

  kakuro: on('numbers', ({ view, answer }) => {
    const grid = squaresOf(view);
    const blocks = must(view.runs);
    const isBlock = (i: number): boolean => blocks[i] !== undefined;
    const runFrom = (i: number, dx: number, dy: number, total: number | undefined) => {
      const line = grid.look(i, dx, dy);
      const end = line.findIndex(isBlock);
      const cells = end < 0 ? line : line.slice(0, end);
      assert.equal(cells.length > 0, total !== undefined, 'a clue is printed exactly where a run starts');
      assert.notEqual(cells.length, 1, 'no run has only one square');
      return total === undefined ? [] : [{ total, cells }];
    };
    const runs = grid.list
      .filter(isBlock)
      .flatMap((i) => [...runFrom(i, 1, 0, blocks[i]?.across), ...runFrom(i, 0, 1, blocks[i]?.down)]);
    // Blocks hold nothing, so this solves for the open squares only.
    const open = grid.list.filter((i) => !isBlock(i));
    const domains = domainsOf(view);
    const runsAt = open.map((i) =>
      runs
        .filter(({ cells }) => cells.includes(i))
        .map(({ total, cells }) => ({ total, places: cells.map((cell) => open.indexOf(cell)) })),
    );
    const broken = (values: Values, n: number): boolean =>
      must(runsAt[n]).some(
        ({ total, places }) =>
          !isSumPossible(
            total,
            places.map((place) => values[place] ?? null),
          ),
      );
    const solutions = solutionsOf(
      open.map((i) => must(domains[i])),
      { broken },
    );
    isOnlySolution(
      solutions,
      open.map((i) => answer[i]),
    );
    assert.ok(grid.list.filter(isBlock).every((i) => answer[i] === null));
  }),
});
