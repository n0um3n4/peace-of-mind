import assert from 'node:assert/strict';
import type { MarksContent } from '../../src/machines/content.ts';
import { must, range } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { type Values, isOnlySolution, solutionsOf } from '../support/search.ts';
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

checkFamily('shading', {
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
