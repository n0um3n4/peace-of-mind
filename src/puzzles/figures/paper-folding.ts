import { range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import { hypot } from '../../core/steady.ts';
import { clearance } from '../../drawing/paper.ts';
import type { Point, Polygon } from '../../drawing/polygon.ts';
const distance = ([x1, y1]: Point, [x2, y2]: Point): number => hypot(x1 - x2, y1 - y2);

/** Places on the folded sheet that keep clear of the edges and of each other. */
export function findSpots(rng: Rng, base: Polygon, wanted: number, radius: number): readonly Point[] | null {
  const spots: Point[] = [];
  for (const n of rng.shuffle(range(17 * 17))) {
    const spot: Point = [10 + (n % 17) * 5, 10 + Math.floor(n / 17) * 5];
    const isFree =
      clearance(base, spot) > radius + 2 && spots.every((other) => distance(other, spot) > 2 * radius + 5);
    if (spots.length < wanted && isFree) spots.push(spot);
  }
  return spots.length === wanted ? spots : null;
}
