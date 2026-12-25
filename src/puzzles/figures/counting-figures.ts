import { at, range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import { isSquare, rectanglesIn, trianglesIn } from '../../drawing/line-art.ts';
import type { Point, Segment } from '../../drawing/polygon.ts';

const COUNTED = {
  triangles: trianglesIn,
  rectangles: rectanglesIn,
  squares: (lines: readonly Segment[]) => rectanglesIn(lines).filter(isSquare),
};
/** A drawing, and what to count in it. */
interface Sketch {
  readonly lines: readonly Segment[];
  readonly what: keyof typeof COUNTED;
}

const line = (x1: number, y1: number, x2: number, y2: number): Segment => [
  [x1, y1],
  [x2, y2],
];
const between = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

/** One triangle, cut by lines from the top and by lines across. */
export function fan({ feet, bars }: { readonly feet: number; readonly bars: number }): Sketch {
  const [top, left, right]: readonly [Point, Point, Point] = [
    [50, 6],
    [6, 92],
    [94, 92],
  ];
  const inner = range(feet).map((n): Segment => [top, between(left, right, (n + 1) / (feet + 1))]);
  const across = range(bars).map((n): Segment => {
    const t = (n + 1) / (bars + 1) + 0.06;
    return [between(top, left, t), between(top, right, t)];
  });
  return { lines: [[top, left], [top, right], [left, right], ...inner, ...across], what: 'triangles' };
}

/** A square with some of its diagonals, middle lines and the lines joining the middles of its sides. */
export function crossed(rng: Rng, extra: number): Sketch {
  const border = [line(8, 8, 92, 8), line(92, 8, 92, 92), line(92, 92, 8, 92), line(8, 92, 8, 8)];
  const diagonals = [line(8, 8, 92, 92), line(92, 8, 8, 92)];
  const middles = [line(50, 8, 50, 92), line(8, 50, 92, 50)];
  const slants = [line(50, 8, 92, 50), line(92, 50, 50, 92), line(50, 92, 8, 50), line(8, 50, 50, 8)];
  return {
    lines: [...border, ...rng.sample([...diagonals, ...middles, ...slants], extra)],
    what: 'triangles',
  };
}

/** A big triangle divided into rows of small ones. */
export function triangular(rows: number): Sketch {
  const [top, left, right]: readonly [Point, Point, Point] = [
    [50, 6],
    [4, 86],
    [96, 86],
  ];
  const cuts = range(rows - 1).map((n) => (n + 1) / rows);
  const inner = cuts.flatMap((t): Segment[] => [
    [between(top, left, t), between(top, right, t)],
    [between(left, top, t), between(left, right, t)],
    [between(right, top, t), between(right, left, t)],
  ]);
  return { lines: [[top, left], [top, right], [left, right], ...inner], what: 'triangles' };
}

/** A sheet of squares. */
export function sheet(columns: number, rows: number, what: Sketch['what']): Sketch {
  const unit = 84 / Math.max(columns, rows);
  const x = (n: number): number => 50 + (n - columns / 2) * unit;
  const y = (n: number): number => 50 + (n - rows / 2) * unit;
  return {
    lines: [
      ...range(rows + 1).map((n) => line(x(0), y(n), x(columns), y(n))),
      ...range(columns + 1).map((n) => line(x(n), y(0), x(n), y(rows))),
    ],
    what,
  };
}
/** One of the inner lines across stops a square short, so that the answer cannot be had from a formula. */
export function shortened(rng: Rng, { lines, what }: Sketch, columns: number, rows: number): Sketch {
  const cut = rng.between(1, rows - 1);
  const [from, to] = at(lines, cut);
  const square = (to[0] - from[0]) / columns;
  return {
    lines: lines.with(
      cut,
      rng.chance(0.5) ? [from, [to[0] - square, to[1]]] : [[from[0] + square, from[1]], to],
    ),
    what,
  };
}

export const drawOneOf =
  (...ideas: readonly ((rng: Rng) => Sketch)[]) =>
  (rng: Rng): Sketch =>
    rng.pick(ideas)(rng);
