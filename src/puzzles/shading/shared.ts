// What the puzzles with yes/no squares have in common.
import type { Address, Cell, Table } from '../../core/address.ts';
import type { Grid } from '../../core/grid.ts';
import { type Bits, NO, UNSURE, YES } from '../../logic/options.ts';
import type { Mark } from '../../machines/content.ts';

/** Nothing is known yet. */
export const allUnsure = <A extends Address>(places: readonly A[]): Table<A, Bits> =>
  places.map(() => UNSURE);

/** What the solver proved, as the marks of the board. */
export const toMark = (value: number): Mark => (value === YES ? YES : NO);

export const shadeOrClear =
  (grid: Grid) =>
  (cell: Cell, value: number): string =>
    value === YES ? `Shade ${grid.name(cell)}` : `Leave ${grid.name(cell)} clear`;
