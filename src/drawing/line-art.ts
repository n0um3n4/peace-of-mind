// Counting shapes in a drawing made of straight lines.
//
// Every side of a triangle lies on one drawn line, and three lines can enclose only one triangle. So instead of
// searching for shapes, go through every group of three lines and ask whether they meet in three different places.
// Nothing can be missed and nothing can be counted twice.
import { at } from '../core/address.ts';
import { angleOf, cos, hypot, sin } from '../core/steady.ts';
import type { Point, Polygon, Segment } from './polygon.ts';

const NEARLY = 1e-6;
/** Closer than this, two points are the same one. The drawings are 100 wide. */
const TOUCHING = 0.01;

const directionOf = ([[x1, y1], [x2, y2]]: Segment): Point => [x2 - x1, y2 - y1];
/** Zero for two directions that are parallel. */
const cross = ([a, b]: Point, [c, d]: Point): number => a * d - b * c;
/** Zero for two directions at a right angle. */
const dot = ([a, b]: Point, [c, d]: Point): number => a * c + b * d;
const distance = ([x1, y1]: Point, [x2, y2]: Point): number => hypot(x2 - x1, y2 - y1);
export const isSamePoint = (a: Point, b: Point): boolean => distance(a, b) < TOUCHING;

/** The point where two lines meet, or null if they do not reach each other. */
export function meet(a: Segment, b: Segment): Point | null {
  const [along, across] = [directionOf(a), directionOf(b)];
  const slope = cross(along, across);
  if (Math.abs(slope) < NEARLY) return null;
  const gap: Point = [b[0][0] - a[0][0], b[0][1] - a[0][1]];
  // How far along each line they meet: 0 is its first end, 1 its second.
  const [t, u] = [cross(gap, across) / slope, cross(gap, along) / slope];
  const isOnLine = (n: number): boolean => n > -NEARLY && n < 1 + NEARLY;
  return isOnLine(t) && isOnLine(u) ? [a[0][0] + along[0] * t, a[0][1] + along[1] * t] : null;
}

export function trianglesIn(lines: readonly Segment[]): Polygon[] {
  const found: Polygon[] = [];
  lines.forEach((a, i) => {
    lines.slice(i + 1).forEach((b, j) => {
      const ab = meet(a, b);
      if (!ab) return;
      for (const c of lines.slice(i + j + 2)) {
        const [bc, ac] = [meet(b, c), meet(a, c)];
        if (bc && ac && !isSamePoint(ab, bc)) found.push([ab, bc, ac]);
      }
    });
  });
  return found;
}

/** The same idea with four lines: two that are parallel, crossed at right angles by two others. */
export function rectanglesIn(lines: readonly Segment[]): Polygon[] {
  const isParallel = (a: Segment, b: Segment): boolean =>
    Math.abs(cross(directionOf(a), directionOf(b))) < NEARLY;
  const pairs = lines.flatMap((a, i) =>
    lines
      .slice(i + 1)
      .filter((b) => isParallel(a, b))
      .map((b) => [a, b] as const),
  );
  return pairs.flatMap(([a, b], i) =>
    pairs.slice(i + 1).flatMap(([c, d]): Polygon[] => {
      if (Math.abs(dot(directionOf(a), directionOf(c))) > NEARLY) return [];
      const [ac, bc, bd, ad] = [meet(a, c), meet(c, b), meet(b, d), meet(d, a)];
      if (!ac || !bc || !bd || !ad || isSamePoint(ac, bc) || isSamePoint(bc, bd)) return [];
      return [[ac, bc, bd, ad]];
    }),
  );
}
export const isSquare = (rectangle: Polygon): boolean => {
  const [a, b, c] = [at(rectangle, 0), at(rectangle, 1), at(rectangle, 2)];
  return Math.abs(distance(a, b) - distance(b, c)) < TOUCHING;
};

/** All points where lines meet or end, in reading order. */
export function cornersOf(lines: readonly Segment[]): Point[] {
  const crossings = lines.flatMap((a, i) => lines.slice(i + 1).map((b) => meet(a, b)));
  const points = [...lines.flat(), ...crossings.filter((point) => point !== null)];
  return points
    .filter((point, i) => points.findIndex((other) => isSamePoint(point, other)) === i)
    .toSorted((a, b) => (Math.abs(a[1] - b[1]) > TOUCHING ? a[1] - b[1] : a[0] - b[0]));
}

/** Where to write a corner's letter: in the widest gap between the lines that leave it. */
export function labelSpot(corner: Point, lines: readonly Segment[], away: number): Point {
  const angles = lines
    .filter(([a, b]) => Math.abs(distance(a, corner) + distance(corner, b) - distance(a, b)) < TOUCHING)
    .flatMap((ends) => ends.filter((end) => !isSamePoint(end, corner)))
    .map((end) => angleOf(end[0] - corner[0], end[1] - corner[1]))
    .toSorted((a, b) => a - b);
  let best = { gap: -1, middle: 0 };
  angles.forEach((angle, i) => {
    const next = angles[i + 1] ?? at(angles, 0) + 360;
    if (next - angle > best.gap + 0.05) best = { gap: next - angle, middle: (angle + next) / 2 };
  });
  return [corner[0] + cos(best.middle) * away, corner[1] + sin(best.middle) * away];
}
