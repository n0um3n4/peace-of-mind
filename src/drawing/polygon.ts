// Flat geometry for the tangram and the folded paper. Every shape is convex, which keeps all of this simple.
import { at } from '../core/address.ts';
import { cos, hypot, sin } from '../core/steady.ts';

export type Point = readonly [x: number, y: number];
export type Polygon = readonly Point[];
/** Two points: from here to there. */
export type Segment = readonly [Point, Point];

const NEARLY = 1e-6; // positions involve √2, so compare with a little slack
const samePoint = ([x1, y1]: Point, [x2, y2]: Point): boolean =>
  Math.abs(x1 - x2) < NEARLY && Math.abs(y1 - y2) < NEARLY;

/** Every side of a polygon, from each corner to the next. */
export const sidesOf = (points: Polygon): Segment[] =>
  points.map((point, i) => [point, at(points, (i + 1) % points.length)] as const);

export const signedArea = (points: Polygon): number =>
  sidesOf(points).reduce((sum, [[x, y], [nextX, nextY]]) => sum + (x * nextY - nextX * y) / 2, 0);

/** Points listed the same way round, so "inside" is always on the same side of every edge. */
const wound = (points: Polygon): Polygon => (signedArea(points) < 0 ? points.toReversed() : points);

/** Where the line from `from` to `to` crosses an edge, given how far each end is on either side of it. */
export function crossingPoint([from, to]: Segment, here: number, there: number): Point {
  const t = here / (here - there);
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}

/** The area shared by two convex shapes: cut the first along each edge of the second. */
export function overlap(a: Polygon, b: Polygon): number {
  let shape = a;
  for (const [[x1, y1], [x2, y2]] of sidesOf(wound(b))) {
    if (shape.length === 0) break;
    const side = ([x, y]: Point): number => (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1);
    const kept: Point[] = [];
    for (const edge of sidesOf(shape)) {
      const [here, there] = [side(edge[0]), side(edge[1])];
      if (here >= 0) kept.push(edge[0]);
      if ((here > 0 && there < 0) || (here < 0 && there > 0)) kept.push(crossingPoint(edge, here, there));
    }
    shape = kept;
  }
  return shape.length < 3 ? 0 : Math.abs(signedArea(shape));
}

/** How much border two shapes share: the total length where their edges lie along each other. */
export function sharedBorder(a: Polygon, b: Polygon): number {
  let total = 0;
  for (const [[x1, y1], [x2, y2]] of sidesOf(a)) {
    const length = hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length];
    const offLine = ([x, y]: Point): boolean => Math.abs((x - x1) * uy - (y - y1) * ux) > NEARLY;
    const along = ([x, y]: Point): number => (x - x1) * ux + (y - y1) * uy;
    for (const [from, to] of sidesOf(b)) {
      if (offLine(from) || offLine(to)) continue;
      const [p, q] = [along(from), along(to)];
      total += Math.max(0, Math.min(length, Math.max(p, q)) - Math.max(0, Math.min(p, q)));
    }
  }
  return total;
}

/**
 * The outline around shapes that lie edge to edge, as closed loops. Walking every shape in the same direction
 * passes each inner border twice, once each way, so those cancel and only the outside is left.
 */
export function mergedOutline(shapes: readonly Polygon[]): Polygon[] {
  const corners = shapes.flat();
  const pieces = shapes.flatMap((shape) =>
    sidesOf(wound(shape)).flatMap(([from, to]): Segment[] => {
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const length = hypot(dx, dy);
      const along = ([x, y]: Point): number => ((x - from[0]) * dx + (y - from[1]) * dy) / length;
      const aside = ([x, y]: Point): number => Math.abs((x - from[0]) * dy - (y - from[1]) * dx) / length;
      // Cut the edge wherever a corner of another shape touches it, so that shared parts match exactly.
      const stops = corners
        .filter((corner) => aside(corner) < 1e-4 && along(corner) > 1e-4 && along(corner) < length - 1e-4)
        .toSorted((a, b) => along(a) - along(b))
        .filter((stop, n, list) => n === 0 || !samePoint(stop, at(list, n - 1)));
      return [from, ...stops].map((start, n) => [start, stops[n] ?? to] as const);
    }),
  );
  const outside = pieces.filter(([a, b]) => !pieces.some(([c, d]) => samePoint(a, d) && samePoint(b, c)));
  const loops: Polygon[] = [];
  for (let first = outside.shift(); first; first = outside.shift()) {
    const loop = [first[0]];
    let end = first[1];
    for (;;) {
      const next = outside.findIndex(([start]) => samePoint(start, end));
      if (next < 0) break;
      for (const [start, stop] of outside.splice(next, 1)) {
        loop.push(start);
        end = stop;
      }
    }
    loops.push(loop);
  }
  return loops;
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

/** Does this shape lie fully inside the figure made of `parts` (which do not overlap each other)? */
export const liesInside = (points: Polygon, parts: readonly Polygon[]): boolean =>
  Math.abs(parts.reduce((sum, part) => sum + overlap(points, part), 0) - Math.abs(signedArea(points))) < 1e-4;

/** Every way to put `points` so that one of its corners meets one of `corners`. */
export const cornerFits = (points: Polygon, corners: Polygon): Point[][] =>
  points.flatMap(([x, y]) => corners.map(([cx, cy]) => moveBy(points, cx - x, cy - y)));

/** The smallest and largest position of any point, across and down. */
export function boundsOf(points: Polygon): { readonly min: Point; readonly max: Point } {
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return { min: [Math.min(...xs), Math.min(...ys)], max: [Math.max(...xs), Math.max(...ys)] };
}
