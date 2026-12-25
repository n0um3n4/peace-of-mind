// Two jugs, a tap and a drain.
//
// There are three things you can do: fill a jug, empty it, pour one into the other. That looks like three
// instructions, but it is one: pour(from, to). Filling is pouring from the tap, emptying is pouring down the
// drain. The tap never runs dry and the drain is never full, and with that the same line of arithmetic covers all
// three.
import { at } from '../core/address.ts';
import { oneOf, shapeOf } from '../core/parse.ts';
import { count } from '../core/text.ts';
import type { JugsContent } from './content.ts';
import { type Journey, journeyMoves } from './journey.ts';
import { type Machine, done, refuse } from './machine.ts';
import { routeGoal, shortestRoute } from './route.ts';

type Jug = 0 | 1;
export interface Pour {
  readonly from: Jug | 'tap';
  readonly to: Jug | 'drain';
}
/** How much is in each jug. */
export type Amounts = readonly number[];

/** Every instruction there is. */
export const POURS: readonly Pour[] = [
  { from: 'tap', to: 0 },
  { from: 0, to: 'drain' },
  { from: 0, to: 1 },
  { from: 'tap', to: 1 },
  { from: 1, to: 'drain' },
  { from: 1, to: 0 },
];

type Sizes = Pick<JugsContent['view'], 'capacity' | 'target'>;

/** Pours until one side is empty or the other is full. Null if nothing would flow. */
export function pourWater({ capacity }: Sizes, amounts: Amounts, { from, to }: Pour): Amounts | null {
  const there = from === 'tap' ? Infinity : at(amounts, from);
  const room = to === 'drain' ? Infinity : at(capacity, to) - at(amounts, to);
  const flow = Math.min(there, room);
  if (flow === 0) return null;
  const drained = from === 'tap' ? amounts : amounts.with(from, at(amounts, from) - flow);
  return to === 'drain' ? drained : drained.with(to, at(drained, to) + flow);
}

export const shortestPours = (sizes: Sizes, amounts: Amounts): readonly Pour[] | null =>
  shortestRoute<Amounts, Pour>(amounts, {
    isDone: (now) => now.includes(sizes.target),
    steps: (now) =>
      POURS.flatMap((step) => {
        const to = pourWater(sizes, now, step);
        return to ? [{ step, to }] : [];
      }),
    key: String,
  });

export function sayPour({ capacity }: Sizes, { from, to }: Pour): string {
  const name = (jug: Jug): string => `the ${at(capacity, jug)}-liter jug`;
  if (from === 'tap') return to === 'drain' ? 'Let the tap run' : `Fill ${name(to)}`;
  return to === 'drain' ? `Empty ${name(from)}` : `Pour ${name(from)} into ${name(to)}`;
}

export function jugsMachine({ view }: JugsContent): Machine<Journey<Amounts, Pour>, Pour, never> {
  return {
    ...journeyMoves<Amounts, Pour>({
      start: view.capacity.map(() => 0),
      take(amounts, step) {
        const after = pourWater(view, amounts, step);
        return after ? done(after) : refuse('Nothing would flow.');
      },
      parse: shapeOf<Pour>({ from: oneOf([0, 1, 'tap']), to: oneOf([0, 1, 'drain']) }),
    }),
    ...routeGoal<Amounts, Pour>({
      isDone: (amounts) => amounts.includes(view.target),
      route: (amounts) => shortestPours(view, amounts) ?? [],
      say: (step, _, left) =>
        `${sayPour(view, step)}. That is the start of the shortest way from here, ${count(left + 1, 'move')} in all.`,
      summary: (moves) => `Measured in ${count(moves, 'move')}; the fewest possible is ${view.best}.`,
    }),
  };
}
