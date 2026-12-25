// The geometry of a grid. Squares are numbered row by row, starting with 0 at the top left.
import { must, range } from './basics.ts';

type Step = readonly [dx: number, dy: number];
export const STRAIGHT: readonly Step[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
export const ALL_WAYS: readonly Step[] = [...STRAIGHT, [1, 1], [1, -1], [-1, 1], [-1, -1]];

export interface Squares {
  readonly list: readonly number[];
  /** The number of a square, or undefined outside the grid. */
  readonly at: (x: number, y: number) => number | undefined;
  /** The squares that share a side with this one, and the ones that touch it at all. */
  readonly sides: (i: number) => readonly number[];
  readonly around: (i: number) => readonly number[];
  readonly row: (i: number) => readonly number[];
  readonly column: (i: number) => readonly number[];
  /** All squares from here in one direction, nearest first. */
  readonly look: (i: number, dx: number, dy: number) => number[];
}

export function squaresOf({ width, height }: { readonly width: number; readonly height: number }): Squares {
  const list = range(width * height);
  const at = (x: number, y: number): number | undefined =>
    x >= 0 && y >= 0 && x < width && y < height ? y * width + x : undefined;
  const near = (steps: readonly Step[]): number[][] =>
    list.map((i) => steps.flatMap(([dx, dy]) => at((i % width) + dx, Math.floor(i / width) + dy) ?? []));
  const [sides, around] = [near(STRAIGHT), near(ALL_WAYS)];
  const rows = range(height).map((y) => list.slice(y * width, (y + 1) * width));
  const columns = range(width).map((x) => list.filter((i) => i % width === x));
  return {
    list,
    at,
    sides: (i) => must(sides[i]),
    around: (i) => must(around[i]),
    row: (i) => must(rows[Math.floor(i / width)]),
    column: (i) => must(columns[i % width]),
    look(i, dx, dy) {
      const seen: number[] = [];
      let [x, y] = [(i % width) + dx, Math.floor(i / width) + dy];
      for (let next = at(x, y); next !== undefined; next = at(x, y)) {
        seen.push(next);
        [x, y] = [x + dx, y + dy];
      }
      return seen;
    },
  };
}

/** Everything that can be reached from `start` through places that pass the test. */
export function flood(
  neighbors: (i: number) => readonly number[],
  start: number,
  test: (i: number) => boolean,
): ReadonlySet<number> {
  const seen = new Set([start]);
  // A set can grow while we walk through it.
  for (const i of seen) for (const next of neighbors(i)) if (test(next)) seen.add(next);
  return seen;
}
