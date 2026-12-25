// Flat geometry for the folded paper. Every shape is convex, which keeps all of this simple.
import { at } from '../core/address.ts';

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

export const center = (points: Polygon): Point => [
  points.reduce((sum, [x]) => sum + x, 0) / points.length,
  points.reduce((sum, [, y]) => sum + y, 0) / points.length,
];

/** The smallest and largest position of any point, across and down. */
export function boundsOf(points: Polygon): { readonly min: Point; readonly max: Point } {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return { min: [Math.min(...xs), Math.min(...ys)], max: [Math.max(...xs), Math.max(...ys)] };
}
