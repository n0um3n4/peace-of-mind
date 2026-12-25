// What the number puzzles have in common.
import { type Address, type Cell, type Table, at, range } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { type Bits, bitOf, upTo, valueOf } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { eachOnce } from '../../logic/rules.ts';
import { type LocalRule, type Rule, createSolver } from '../../logic/solver.ts';
import type { GridFrame, NumbersContent } from '../../machines/content.ts';
import { type Fair, deduced } from '../fair.ts';

export const ANY_DIGIT = upTo(9);

/** A group of nine squares that holds every digit once. */
export interface House {
  readonly cells: readonly Cell[];
  readonly name: string;
}
export function sudokuHouses(grid: Grid): {
  readonly houses: readonly House[];
  readonly boxOf: Table<Cell, number>;
} {
  const boxes = range(9).map((box) =>
    range(9).map((i) => grid.cellAt((box % 3) * 3 + (i % 3), Math.floor(box / 3) * 3 + Math.floor(i / 3))),
  );
  return {
    boxOf: grid.cells.map((cell) => boxes.findIndex((box) => box.includes(cell))),
    houses: [
      ...grid.rows.map((cells, i) => ({ cells, name: `row ${i + 1}` })),
      ...grid.columns.map((cells, i) => ({ cells, name: `column ${i + 1}` })),
      ...boxes.map((cells, i) => ({ cells, name: `box ${i + 1}` })),
    ],
  };
}

/** Every number once in each row and column. */
export const latinRules = <A extends Address>(grid: Grid<A>): LocalRule<A>[] => [
  ...grid.rows.map((line, i) => eachOnce(line, `row ${i + 1}`)),
  ...grid.columns.map((line, i) => eachOnce(line, `column ${i + 1}`)),
];

/** "R1C2 is 5" */
export const sayNumber =
  <A extends Address>(grid: Grid<A>) =>
  (cell: A, value: number): string =>
    `${grid.name(cell)} is ${value}`;

/** What a solver knows at the start: the printed numbers, and `otherwise` for every other square. */
export const startWith = <A extends Address>(
  answer: Table<A, number>,
  cells: readonly A[],
  shown: ReadonlySet<A>,
  otherwise: Bits,
): Table<A, Bits> => cells.map((cell) => (shown.has(cell) ? bitOf(at(answer, cell)) : otherwise));

/** The same as text, for the player. */
export const printed = <A extends Address>(
  answer: Table<A, number>,
  cells: readonly A[],
  shown: ReadonlySet<A>,
): Table<A, string | null> => cells.map((cell) => (shown.has(cell) ? String(at(answer, cell)) : null));

/** Sudoku and its diagonal cousin differ only in the extra houses and in what the board draws. */
export function makeSudoku(
  rng: Rng,
  { least, chain }: { readonly least: number; readonly chain: number },
  extra: { readonly houses?: (grid: Grid) => readonly House[]; readonly frame?: Partial<GridFrame> } = {},
): Fair<NumbersContent> {
  const grid = createGrid(9);
  const { houses, boxOf } = sudokuHouses(grid);
  const rules: Rule<Cell>[] = [...houses, ...(extra.houses?.(grid) ?? [])].map(({ cells, name }) =>
    eachOnce(cells, name),
  );
  const solver = createSolver(grid.cells, rules);
  const blank = grid.cells.map(() => ANY_DIGIT);
  const answer = Array.from(
    retry(() => solver.build(blank, rng, { budget: 400 })),
    valueOf,
  );
  // Remove squares in opposite pairs, the traditional symmetrical look.
  const half = grid.cells.slice(0, 41);
  const withOpposites = (left: ReadonlySet<Cell>): ReadonlySet<Cell> =>
    new Set([...left].flatMap((cell) => [cell, grid.cellAt(8 - grid.xOf(cell), 8 - grid.yOf(cell))]));
  return retry(() => {
    const proven = strip(
      half,
      rng,
      (left) => solver.solve(startWith(answer, grid.cells, withOpposites(left), ANY_DIGIT), { chain }),
      Math.ceil(least / 2),
    );
    return (
      proven &&
      deduced(proven.proof, {
        view: {
          width: 9,
          height: 9,
          max: 9,
          regions: boxOf,
          ...extra.frame,
          given: printed(answer, grid.cells, withOpposites(proven.clues)),
        },
        answer: proven.proof.answer,
        steps: explain(proven.proof, sayNumber(grid)),
      })
    );
  });
}
