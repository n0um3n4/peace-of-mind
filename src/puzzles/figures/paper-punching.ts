import { range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import { hypot } from '../../core/steady.ts';
import type { Ink } from '../../drawing/figure.ts';
import { type Crease, type Paper, baseOf, clearance } from '../../drawing/paper.ts';
import type { Point } from '../../drawing/polygon.ts';

const HOLE = 4.5;
export const hole = ([x, y]: Point): Ink => ({ kind: 'disc', x, y, radius: HOLE, fill: 'solid' });
const distance = ([x1, y1]: Point, [x2, y2]: Point): number => hypot(x2 - x1, y2 - y1);
/** Two layers folded exactly onto each other give the same hole. */
export const unique = (points: readonly Point[]): readonly Point[] =>
  points.filter((point, i) => points.findIndex((other) => distance(point, other) < 1) === i);

/** Creases that do not split the sheet in half: a strip along one side, or a corner. */
export function offCenter(rng: Rng): Crease {
  const [near, far, middle] = [8, 92, 50];
  const strip = rng.pick([29, 34]);
  return rng.pick<Crease>([
    { at: [near + strip, 0], toward: [-1, 0] },
    { at: [far - strip, 0], toward: [1, 0] },
    { at: [0, near + strip], toward: [0, -1] },
    { at: [0, far - strip], toward: [0, 1] },
    { at: [middle, near], toward: [-1, -1] },
    { at: [middle, near], toward: [1, -1] },
    { at: [middle, far], toward: [-1, 1] },
    { at: [middle, far], toward: [1, 1] },
  ]);
}

/** Places for the holes, clearly on or off every layer. One that clips an edge would be impossible to judge. */
export function findHoles(rng: Rng, paper: Paper, wanted: number): readonly Point[] | null {
  const isClear = (spot: Point): boolean =>
    paper.layers.every(({ points }) => Math.abs(clearance(points, spot)) > HOLE + 2.5);
  const holes: Point[] = [];
  for (const n of rng.shuffle(range(21 * 21))) {
    const spot: Point = [10 + (n % 21) * 4, 10 + Math.floor(n / 21) * 4];
    const isFree = holes.every((other) => distance(other, spot) > 3 * HOLE);
    if (holes.length < wanted && clearance(baseOf(paper), spot) > 0 && isClear(spot) && isFree)
      holes.push(spot);
  }
  return holes.length === wanted ? holes : null;
}
