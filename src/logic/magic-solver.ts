// A solver for magic squares that works the way a person would: find the total that every line must have, then
// complete any line where a single number is missing. (The numbers grow past 31, too many for the engine.)
import { type Cell, type Table, at, range } from '../core/address.ts';
import type { Grid } from '../core/grid.ts';
import { type Finding, prove } from './proof.ts';
import type { Verdict } from './solver.ts';

/** All rows, columns and long diagonals. */
const magicLines = (grid: Grid): { readonly cells: readonly Cell[]; readonly name: string }[] => [
  ...grid.rows.map((cells, i) => ({ cells, name: `row ${i + 1}` })),
  ...grid.columns.map((cells, i) => ({ cells, name: `column ${i + 1}` })),
  { cells: range(grid.width).map((i) => grid.cellAt(i, i)), name: 'the diagonal from the top left' },
  {
    cells: range(grid.width).map((i) => grid.cellAt(grid.width - 1 - i, i)),
    name: 'the diagonal from the top right',
  },
];

export function solveMagic(grid: Grid, shown: Table<Cell, number | null>): Verdict<Cell> {
  const values = [...shown];
  const isGap = (cell: Cell): boolean => at(values, cell) === null;
  const sum = (cells: readonly Cell[]): number =>
    cells.reduce((all, cell) => all + (at(values, cell) ?? 0), 0);
  const stuck = (): Verdict<Cell> => ({
    status: 'stuck',
    options: new Int32Array(grid.size),
    unclear: grid.cells.filter(isGap),
  });

  const lines = magicLines(grid);
  const full = lines.find(({ cells }) => !cells.some(isGap));
  const middle = grid.width === 3 ? at(values, 4) : null;
  let total: number;
  let intro: string;
  if (full) {
    total = sum(full.cells);
    intro = `${full.name} is complete and adds up to ${total}, so every line must. The rest of `;
  } else if (middle !== null) {
    total = middle * 3;
    intro = `in a 3×3 square every line adds up to three times the middle number, here ${total}. The rest of `;
  } else return stuck();

  const found: Finding<Cell>[] = [];
  for (;;) {
    const line = lines.find(({ cells }) => cells.filter(isGap).length === 1);
    const gap = line?.cells.find(isGap);
    if (!line || gap === undefined) break;
    const have = sum(line.cells);
    const value = total - have;
    values[gap] = value;
    found.push({ place: gap, value, why: `${intro}${line.name} makes ${have}, which leaves ${value}` });
    intro = 'the rest of ';
  }
  const answer = values.filter((value) => value !== null);
  return answer.length === grid.size ? prove<Cell>(answer, () => found) : stuck();
}
