// Everything the grid puzzles need to know about "which square is next to which".
import { type Address, type Cell, type Table, at, createAddresses, range } from './address.ts';
import type { Rng } from './random.ts';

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

/** Every pair of side-by-side squares, once each. */
export const touchingPairs = <A extends Address>(grid: Grid<A>): (readonly [A, A])[] =>
  grid.cells.flatMap((a) =>
    at(grid.sides, a)
      .filter((b) => b > a)
      .map((b) => [a, b] as const),
  );

/** The connected groups formed by the squares that pass `test`. */
export function groupsOf<A extends Address>(grid: Grid<A>, test: (cell: A) => boolean): A[][] {
  const seen = new Set<A>();
  const groups: A[][] = [];
  for (const start of grid.cells) {
    if (seen.has(start) || !test(start)) continue;
    const group = [start];
    seen.add(start);
    // The list grows while we walk along it, until no new neighbor turns up.
    for (const cell of group) {
      for (const next of at(grid.sides, cell)) {
        if (seen.has(next) || !test(next)) continue;
        seen.add(next);
        group.push(next);
      }
    }
    groups.push(group);
  }
  return groups;
}

const NOBODY = -1;

/**
 * Cut the grid into random connected regions of min..max squares.
 * Corners that get boxed in leave scraps smaller than min. They are merged into a neighbor with room
 * ('merge', and the result is null if none has any) or left as small regions ('keep').
 */
export function randomRegions<A extends Address>(
  grid: Grid<A>,
  rng: Rng,
  { min, max, scraps }: { readonly min: number; readonly max: number; readonly scraps: 'merge' | 'keep' },
): A[][] | null {
  const owner = grid.cells.map(() => NOBODY);
  const groups: A[][] = [];
  for (const start of rng.shuffle(grid.cells)) {
    if (at(owner, start) !== NOBODY) continue;
    const group = [start];
    owner[start] = groups.length;
    const goal = rng.between(min, max);
    while (group.length < goal) {
      const edge = group.flatMap((cell) => at(grid.sides, cell)).filter((cell) => at(owner, cell) === NOBODY);
      if (edge.length === 0) break;
      const next = rng.pick(edge);
      owner[next] = groups.length;
      group.push(next);
    }
    groups.push(group);
  }
  for (const [id, group] of groups.entries()) {
    if (scraps === 'keep' || group.length === 0 || group.length >= min) continue;
    const neighbors = group.flatMap((cell) => at(grid.sides, cell)).map((cell) => at(owner, cell));
    const hosts = [...new Set(neighbors)].filter(
      (other) => other !== id && at(groups, other).length + group.length <= max,
    );
    if (hosts.length === 0) return null;
    const host = rng.pick(hosts);
    for (const cell of group) owner[cell] = host;
    at(groups, host).push(...group);
    groups[id] = [];
  }
  return groups.filter((group) => group.length > 0).map((group) => group.toSorted((a, b) => a - b));
}

/** Turn a list of groups into "which group is each square in". */
export function ownerOf<A extends Address>(
  cells: readonly A[],
  groups: readonly (readonly A[])[],
): Table<A, number> {
  const owner = cells.map(() => NOBODY);
  groups.forEach((group, id) => {
    for (const cell of group) owner[cell] = id;
  });
  return owner;
}
