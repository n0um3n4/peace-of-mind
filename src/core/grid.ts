// Everything the grid puzzles need to know about "which square is next to which".
import { type Address, type Cell, type Table, at, createAddresses, range } from './address.ts';

export type Direction = readonly [dx: number, dy: number];
/** Up, right, down, left. Opposite directions are two apart. */
export const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const satisfies readonly Direction[];
const AROUND: readonly Direction[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

/**
 * A rectangle of squares, numbered left to right and top to bottom. The type says what kind of squares they
 * are, so that a puzzle with two grids (say, nine digits inside a 7 x 7 board) cannot confuse them.
 */
export interface Grid<A extends Address = Cell> {
  readonly width: number;
  readonly height: number;
  readonly size: number;
  readonly cells: readonly A[];
  readonly rows: readonly (readonly A[])[];
  readonly columns: readonly (readonly A[])[];
  /** The up to 4 squares sharing a side, and the up to 8 squares touching at all. */
  readonly sides: Table<A, readonly A[]>;
  readonly around: Table<A, readonly A[]>;
  readonly inside: (x: number, y: number) => boolean;
  readonly cellAt: (x: number, y: number) => A;
  readonly xOf: (cell: A) => number;
  readonly yOf: (cell: A) => number;
  readonly name: (cell: A) => string;
  /** All squares seen from `cell` in one direction, nearest first. */
  readonly ray: (cell: A, direction: Direction) => A[];
}

export function createGrid<A extends Address = Cell>(width: number, height = width): Grid<A> {
  const cells = createAddresses<A>(width * height);
  const cellAt = (x: number, y: number): A => at(cells, y * width + x);
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height;
  const xOf = (cell: A): number => cell % width;
  const yOf = (cell: A): number => Math.floor(cell / width);
  const reach = (steps: readonly Direction[]): A[][] =>
    cells.map((cell) =>
      steps
        .map(([dx, dy]) => [xOf(cell) + dx, yOf(cell) + dy] as const)
        .filter(([x, y]) => inside(x, y))
        .map(([x, y]) => cellAt(x, y)),
    );
  return {
    width,
    height,
    size: cells.length,
    cells,
    rows: range(height).map((y) => range(width).map((x) => cellAt(x, y))),
    columns: range(width).map((x) => range(height).map((y) => cellAt(x, y))),
    sides: reach(SIDES),
    around: reach(AROUND),
    inside,
    cellAt,
    xOf,
    yOf,
    name: (cell) => `R${yOf(cell) + 1}C${xOf(cell) + 1}`,
    ray(cell, [dx, dy]) {
      const seen: A[] = [];
      for (let x = xOf(cell) + dx, y = yOf(cell) + dy; inside(x, y); x += dx, y += dy)
        seen.push(cellAt(x, y));
      return seen;
    },
  };
}
