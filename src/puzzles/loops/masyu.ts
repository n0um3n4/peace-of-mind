import type { Dot, Link } from '../../core/address.ts';
import { SIDES } from '../../core/grid.ts';
import type { Lattice } from '../../core/lattice.ts';

const COLORS = ['white', 'black'] as const;
type Color = (typeof COLORS)[number];

/** What a circle sees in one direction: the link leaving it, and the next link straight on. */
interface Arm {
  readonly near: Link | null;
  readonly far: Link | null;
}
export const armsOf = ({ points, linkBetween }: Lattice, dot: Dot): readonly Arm[] =>
  SIDES.map((direction) => {
    const [first, second] = points.ray(dot, direction);
    return {
      near: first === undefined ? null : linkBetween(dot, first),
      far: first === undefined || second === undefined ? null : linkBetween(first, second),
    };
  });

/** Does the line around this circle behave as its color demands? */
export function obeys(color: Color, arms: readonly Arm[], isDrawn: (link: Link) => boolean): boolean {
  const used = arms.flatMap(({ near, far }, side) => (near !== null && isDrawn(near) ? [{ side, far }] : []));
  const [first, second, ...more] = used;
  if (!first || !second || more.length > 0) return false;
  const isStraight = second.side - first.side === 2; // opposite sides are two apart
  const carriesOn = used.filter(({ far }) => far !== null && isDrawn(far)).length;
  return color === 'white' ? isStraight && carriesOn < 2 : !isStraight && carriesOn === 2;
}
