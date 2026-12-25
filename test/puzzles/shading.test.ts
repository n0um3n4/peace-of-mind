import assert from 'node:assert/strict';
import type { MarksContent } from '../../src/machines/content.ts';
import { must, range, sum } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { type Values, isOnlySolution, solutionsOf, solutionsWithTies } from '../support/search.ts';
import { squaresOf } from '../support/squares.ts';

const CLEAR = 1;
const FULL = 2; // shaded, a bulb, a star or a mine

const howMany = (values: Values, squares: readonly number[], value: number | null): number =>
  squares.filter((i) => values[i] === value).length;
/** Can these squares still end up with exactly `total` full ones? */
function canHold(values: Values, squares: readonly number[], total: number): boolean {
  const full = howMany(values, squares, FULL);
  return full <= total && full + howMany(values, squares, null) >= total;
}
/** Solves a grid in which some squares (walls, numbers) are not part of the answer and stay clear. */
function hasOnlyAnswer(
  answer: MarksContent['answer'],
  isAsked: (i: number) => boolean,
  broken: (values: Values, i: number) => boolean,
): void {
  const squares = range(answer.length);
  assert.deepEqual(
    squares.filter((i) => answer[i] !== null),
    squares.filter(isAsked),
    'exactly the open squares are asked for',
  );
  const solutions = solutionsOf(
    squares.map((i) => (isAsked(i) ? [CLEAR, FULL] : [CLEAR])),
    { broken },
  );
  isOnlySolution(
    solutions.map((values) => values.map((value, i) => (isAsked(i) ? value : null))),
    answer,
  );
}

/** Every way to put runs of these lengths into a row, with at least one clear square in between. */
function runsIn(length: number, [run, ...rest]: readonly number[]): number[][] {
  if (run === undefined || run === 0) return [range(length).map(() => CLEAR)];
  const later = sum(rest) + rest.length;
  return range(length - run - later + 1).flatMap((start) => {
    const head = [
      ...range(start).map(() => CLEAR),
      ...range(run).map(() => FULL),
      ...(rest.length > 0 ? [CLEAR] : []),
    ];
    return runsIn(length - head.length, rest).map((tail) => [...head, ...tail]);
  });
}

checkFamily('shading', {
  nonogram: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const { rows, columns } = must(view.outside);
    const ties = [
      ...rows.map((runs, y) => ({
        cells: grid.row(y * view.width),
        allowed: runsIn(view.width, runs),
      })),
      ...columns.map((runs, x) => ({ cells: grid.column(x), allowed: runsIn(view.height, runs) })),
    ];
    const domains = grid.list.map(() => [CLEAR, FULL]);
    isOnlySolution(solutionsWithTies(domains, [], ties), answer);
  }),

  minesweeper: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const given = must(view.given);
    const isOpen = (i: number): boolean => given[i] !== null;
    hasOnlyAnswer(
      answer,
      (i) => !isOpen(i),
      (values, i) =>
        [i, ...grid.around(i)].some((j) => isOpen(j) && !canHold(values, grid.around(j), Number(given[j]))),
    );
  }),
});
