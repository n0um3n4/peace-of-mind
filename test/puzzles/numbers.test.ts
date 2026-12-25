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
function calculate(a: number, sign: string, b: number): number {
  switch (sign) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      return a / b;
    default:
      return assert.fail(`${sign} is not a sign`);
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

  hidoku: on('numbers', ({ view, answer }) => {
    const grid = squaresOf(view);
    const given = must(view.given);
    const homes = new Map(given.flatMap((text, i) => (text === null ? [] : [[Number(text), i] as const])));
    const homeOf = (number: number): number => must(homes.get(number), `a printed ${number}`);
    const ends = [homeOf(1), homeOf(grid.list.length)];
    assert.deepEqual(
      must(view.circles).toSorted(ascending),
      ends.toSorted(ascending),
      'both ends are circled',
    );

    const stepsBetween = (a: number, b: number): number =>
      Math.max(
        Math.abs((a % view.width) - (b % view.width)),
        Math.abs(Math.floor(a / view.width) - Math.floor(b / view.width)),
      );
    /** Standing at `here` with number n: can the chain still visit square i before it has to be at `next`? */
    const canVisit = (i: number, here: number, n: number, next: number): boolean =>
      stepsBetween(here, i) + stepsBetween(i, homeOf(next)) <= next - n;
    // The printed numbers cut the chain into stretches. For the end of each stretch, these are the squares that
    // no later stretch can reach. So if one of them is left behind, there is no need to go on.
    const printed = [...homes.keys()].toSorted(ascending);
    const lastChance = new Map(printed.map((number) => [number, [homeOf(number)]]));
    for (const i of grid.list.filter((square) => given[square] === null)) {
      const stretch = printed.findLastIndex(
        (from, k) => k + 1 < printed.length && canVisit(i, homeOf(from), from, must(printed[k + 1])),
      );
      must(lastChance.get(must(printed[stretch + 1]))).push(i);
    }

    const solutions: (number | null)[][] = [];
    const chain = grid.list.map((): number | null => null);
    const walk = (i: number, n: number): void => {
      if (solutions.length > 1) return;
      if (homes.has(n) ? homes.get(n) !== i : given[i] !== null) return;
      chain[i] = n;
      const next = printed.find((number) => number > n);
      if (next === undefined) solutions.push([...chain]);
      else if (
        must(lastChance.get(next)).every((other) => chain[other] !== null || canVisit(other, i, n, next))
      )
        for (const beside of grid.around(i)) if (chain[beside] === null) walk(beside, n + 1);
      chain[i] = null;
    };
    walk(homeOf(1), 1);
    isOnlySolution(solutions, answer);
  }),

  'math-crossword': on('numbers', ({ view, answer }) => {
    // The nine numbers are on even rows and columns. The signs and totals between them are printed.
    const spot = (x: number, y: number): number => y * 2 * view.width + x * 2;
    const spots = range(9).map((n) => spot(n % 3, Math.floor(n / 3)));
    const label = (i: number): string => must(must(view.labels)[i]);
    const lineFrom = (places: readonly number[], step: number) => ({
      places,
      first: label(must(spots[must(places[0])]) + step),
      second: label(must(spots[must(places[1])]) + step),
      total: Number(label(must(spots[must(places[2])]) + 2 * step)),
    });
    const lines = range(3).flatMap((n) => [
      lineFrom([3 * n, 3 * n + 1, 3 * n + 2], 1),
      lineFrom([n, n + 3, n + 6], view.width),
    ]);
    const isWrong = (values: Values, { places, first, second, total }: (typeof lines)[number]): boolean => {
      const [a, b, c] = places.flatMap((n) => values[n] ?? []);
      if (a === undefined || b === undefined || c === undefined) return false; // not complete yet
      return Math.abs(calculate(calculate(a, first, b), second, c) - total) > 1e-9; // 7 ÷ 3 × 9 is 21 as well
    };
    const broken = (values: Values, n: number): boolean =>
      repeats(values, n, range(9)) || lines.some((line) => line.places.includes(n) && isWrong(values, line));
    const domains = domainsOf(view);
    isOnlySolution(
      solutionsOf(
        spots.map((i) => must(domains[i])),
        { broken },
      ),
      spots.map((i) => answer[i]),
    );
  }),
});
