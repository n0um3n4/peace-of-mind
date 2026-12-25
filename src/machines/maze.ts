// A word hidden along a winding path. What is written down is the whole path so far.
import { type Address, type Cell, at, createAddresses } from '../core/address.ts';
import { type Grid, createGrid } from '../core/grid.ts';
import { listOf, oneOf } from '../core/parse.ts';
import type { MazeContent } from './content.ts';
import type { SheetMachine } from './answer.ts';
import { type Put, type Sheet, sheetMoves } from './sheet.ts';

export type Path = readonly Cell[];
export type MazeBanks = { path: { at: Address<'path'>; value: Path } };
const ONLY = at(createAddresses<Address<'path'>>(1), 0);

export const writePath = (value: Path): readonly Put<MazeBanks>[] => [{ bank: 'path', at: ONLY, value }];
export const pathOn = ({ path }: Sheet<MazeBanks>): Path => at(path, ONLY);

const isNext = (grid: Grid, path: Path, cell: Cell): boolean => {
  const end = path.at(-1);
  return end === undefined || at(grid.sides, end).includes(cell);
};
/** Dragging on: one square further, or one square back. Anything else is ignored. */
export function dragPath(grid: Grid, path: Path, cell: Cell, longest: number): Path {
  if (path.at(-2) === cell) return path.slice(0, -1);
  return path.includes(cell) || !isNext(grid, path, cell) || path.length === longest ? path : [...path, cell];
}
/** A press can also cut the path back to an earlier square, or start again somewhere else. */
export function pressPath(grid: Grid, path: Path, cell: Cell, longest: number): Path {
  if (path.at(-1) === cell) return path.slice(0, -1);
  if (path.includes(cell)) return path.slice(0, path.indexOf(cell) + 1);
  return isNext(grid, path, cell) ? dragPath(grid, path, cell, longest) : [cell];
}

export function mazeMachine({ view, answer }: MazeContent): SheetMachine<MazeBanks> {
  const grid = createGrid(view.width, view.height);
  const isPath = (path: Path): boolean =>
    path.length <= view.length &&
    new Set(path).size === path.length &&
    path.every((cell, i) => isNext(grid, path.slice(0, i), cell));
  const moves = sheetMoves<MazeBanks>({ path: { blank: [[]], parse: listOf(oneOf(grid.cells)) } }, (sheet) =>
    isPath(pathOn(sheet)),
  );
  return {
    ...moves,
    isSolved: (sheet) =>
      pathOn(sheet)
        .map((cell) => at(view.letters, cell))
        .join('') === answer.word,
    finish: () => writePath(answer.cells),
    hint(sheet) {
      // Keep what is right and add one letter.
      const path = pathOn(sheet);
      const right = answer.cells.findIndex((cell, i) => cell !== path[i]);
      if (right < 0) return null;
      const cell = at(answer.cells, right);
      const place = `row ${grid.yOf(cell) + 1}, column ${grid.xOf(cell) + 1}`;
      return {
        text: `Letter ${right + 1} is the ${answer.word[right]} in ${place}.`,
        program: writePath(answer.cells.slice(0, right + 1)),
      };
    },
  };
}
