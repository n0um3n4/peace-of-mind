// Flat geometry for the tangram and the folded paper. Every shape is convex, which keeps all of this simple.
import { at } from '../core/address.ts';
import { cos, sin } from '../core/steady.ts';

export type Point = readonly [x: number, y: number];
export type Polygon = readonly Point[];
/** Two points: from here to there. */
export type Segment = readonly [Point, Point];

/** Every side of a polygon, from each corner to the next. */
export const sidesOf = (points: Polygon): Segment[] =>
  points.map((point, i) => [point, at(points, (i + 1) % points.length)] as const);

export const signedArea = (points: Polygon): number =>
  sidesOf(points).reduce((sum, [[x, y], [nextX, nextY]]) => sum + (x * nextY - nextX * y) / 2, 0);

/** Where the line from `from` to `to` crosses an edge, given how far each end is on either side of it. */
export function crossingPoint([from, to]: Segment, here: number, there: number): Point {
  const t = here / (here - there);
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}

export const moveBy = (points: Polygon, dx: number, dy: number): Point[] =>
  points.map(([x, y]) => [x + dx, y + dy] as const);
export const center = (points: Polygon): Point => [
  points.reduce((sum, [x]) => sum + x, 0) / points.length,
  points.reduce((sum, [, y]) => sum + y, 0) / points.length,
];
export function turnBy(points: Polygon, eighths: number, flipped = false): Point[] {
  const [c, s] = [cos(eighths * 45), sin(eighths * 45)];
  return points
    .map(([x, y]) => [flipped ? -x : x, y] as const)
    .map(([x, y]) => [x * c - y * s, x * s + y * c] as const);
}

/** The seven tangram pieces, cut from a square of area 8. */
export interface TangramPiece {
  readonly name: string;
  readonly points: Polygon;
  /** Differs from its mirror image, so turning alone is not always enough. */
  readonly canFlip?: true;
}
const R = Math.SQRT2;
const triangle = (name: string, side: number): TangramPiece => ({
  name: `${name} triangle`,
  points: [
    [0, 0],
    [side, 0],
    [0, side],
  ],
});
export const PIECES: readonly TangramPiece[] = [
  triangle('large', 2),
  triangle('large', 2),
  triangle('medium', R),
  triangle('small', 1),
  triangle('small', 1),
  {
    name: 'square',
    points: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  },
  {
    name: 'parallelogram',
    points: [
      [0, 0],
      [1, 0],
      [2, 1],
      [1, 1],
    ],
    canFlip: true,
  },
];

/** Every way to put `points` so that one of its corners meets one of `corners`. */
export const cornerFits = (points: Polygon, corners: Polygon): Point[][] =>
  points.flatMap(([x, y]) => corners.map(([cx, cy]) => moveBy(points, cx - x, cy - y)));

/** The smallest and largest position of any point, across and down. */
export function boundsOf(points: Polygon): { readonly min: Point; readonly max: Point } {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return { min: [Math.min(...xs), Math.min(...ys)], max: [Math.max(...xs), Math.max(...ys)] };
}
