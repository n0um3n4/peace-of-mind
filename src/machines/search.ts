// Words hidden in a grid of letters. A step is a straight line from one letter to another.
import { type Cell, at, lastOf } from '../core/address.ts';
import { type Grid, createGrid } from '../core/grid.ts';
import { oneOf, shapeOf } from '../core/parse.ts';
import type { SearchContent } from './content.ts';
import { type Journey, journeyMoves } from './journey.ts';
import { type Machine, done, refuse } from './machine.ts';

export interface Line {
  readonly from: Cell;
  readonly to: Cell;
}
/** The words found so far. */
export type Found = readonly string[];

/** The squares between two others, bent to the nearest of the eight directions. */
export function cellsOnLine(grid: Grid, { from, to }: Line): Cell[] {
  const [dx, dy] = [grid.xOf(to) - grid.xOf(from), grid.yOf(to) - grid.yOf(from)];
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0) return [from];
  return [from, ...grid.ray(from, [Math.round(dx / steps), Math.round(dy / steps)]).slice(0, steps)];
}

export function searchMachine({ view, answer }: SearchContent): Machine<Journey<Found, Line>, Line, Cell> {
  const grid = createGrid(view.width, view.height);
  const cell = oneOf(grid.cells);
  const missing = (found: Found) => answer.filter(({ word }) => !found.includes(word));
  return {
    ...journeyMoves<Found, Line>({
      start: [],
      take(found, line) {
        const letters = cellsOnLine(grid, line).map((square) => at(view.letters, square));
        const text = letters.join('');
        const backwards = letters.toReversed().join('');
        const word = view.words.find((other) => other === text || other === backwards);
        if (word === undefined) return refuse(`${text} is not on the list.`);
        return found.includes(word) ? refuse(`${word} is already marked.`) : done([...found, word]);
      },
      parse: shapeOf({ from: cell, to: cell }),
    }),
    isSolved: ({ position }) => missing(position).length === 0,
    finish: ({ position }) =>
      missing(position).map(({ cells }) => ({ from: at(cells, 0), to: lastOf(cells) })),
    hint({ position }) {
      const [next] = missing(position);
      if (!next) return null;
      const place = at(next.cells, 0);
      const where = `row ${grid.yOf(place) + 1}, column ${grid.xOf(place) + 1}`;
      return {
        text: `${next.word} starts at the highlighted ${next.word[0]}, in ${where}.`,
        program: [],
        place,
      };
    },
  };
}
