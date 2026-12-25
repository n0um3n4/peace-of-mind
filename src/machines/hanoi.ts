// Tower of Hanoi. A step takes the top disc of one peg and puts it on another.
import { at, range } from '../core/address.ts';
import { oneOf, shapeOf } from '../core/parse.ts';
import { count } from '../core/text.ts';
import type { HanoiContent, Peg } from './content.ts';
import { type Journey, journeyMoves } from './journey.ts';
import { type Machine, done, refuse } from './machine.ts';
import { routeGoal } from './route.ts';

/** The peg each disc is on, smallest disc first. */
export type Discs = readonly Peg[];
export interface Carry {
  readonly from: Peg;
  readonly to: Peg;
}

export const PEGS = [0, 1, 2] as const;
export const PEG_NAMES = ['left', 'middle', 'right'] as const;
/** The peg that is neither of these two. */
const third = (a: Peg, b: Peg): Peg => at(PEGS, 3 - a - b);
/** Discs are listed from small to large, so the first one on a peg is the one on top. */
export const topDisc = (discs: Discs, peg: Peg): number | undefined => {
  const disc = discs.indexOf(peg);
  return disc < 0 ? undefined : disc;
};

/**
 * What stands in the way of the goal, from the largest disc down. A disc already in place needs nothing. Otherwise
 * everything smaller has to wait on the third peg, so that becomes the goal for the discs above it.
 */
function outOfPlace(discs: Discs, goal: Peg): { readonly disc: number; readonly to: Peg }[] {
  let target = goal;
  return range(discs.length)
    .toReversed()
    .flatMap((disc) => {
      const [from, to] = [at(discs, disc), target];
      if (from === to) return [];
      target = third(from, to);
      return [{ disc, to }];
    });
}
/** The fewest moves from any position: each disc that is out of place doubles what is above it. */
export const fewestMoves = (discs: Discs, goal: Peg): number =>
  outOfPlace(discs, goal).reduce((sum, { disc }) => sum + 2 ** disc, 0);

const carry = (discs: Discs, { from, to }: Carry): Discs => discs.with(discs.indexOf(from), to);
function bestRoute(start: Discs, goal: Peg): readonly Carry[] {
  const route: Carry[] = [];
  let discs = start;
  for (;;) {
    const next = outOfPlace(discs, goal).at(-1);
    if (!next) return route;
    const step = { from: at(discs, next.disc), to: next.to };
    route.push(step);
    discs = carry(discs, step);
  }
}

export function hanoiMachine({ view }: HanoiContent): Machine<Journey<Discs, Carry>, Carry, never> {
  const { goal } = view;
  return {
    ...journeyMoves<Discs, Carry>({
      start: view.pegs,
      take(discs, step) {
        const [disc, onto] = [topDisc(discs, step.from), topDisc(discs, step.to)];
        if (disc === undefined) return refuse(`The ${PEG_NAMES[step.from]} peg is empty.`);
        if (onto !== undefined && onto < disc) return refuse('A larger disc cannot go on a smaller one.');
        return done(carry(discs, step));
      },
      parse: shapeOf<Carry>({ from: oneOf(PEGS), to: oneOf(PEGS) }),
    }),
    ...routeGoal<Discs, Carry>({
      isDone: (discs) => discs.every((peg) => peg === goal),
      route: (discs) => bestRoute(discs, goal),
      say({ from, to }, discs, left) {
        const text = `Disc ${(topDisc(discs, from) ?? 0) + 1} goes to the ${PEG_NAMES[to]} peg.`;
        return left > 0 ? `${text} From there it takes ${count(left, 'more move')} at best.` : text;
      },
      summary: (moves) => `It took ${count(moves, 'move')}; the fewest possible is ${view.best}.`,
    }),
  };
}
