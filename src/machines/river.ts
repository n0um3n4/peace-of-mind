// Getting everything across the river without anyone being eaten. A step is a load: the passengers in the boat.
import { at, range } from '../core/address.ts';
import { listOf, wholeNumber } from '../core/parse.ts';
import { count, joined } from '../core/text.ts';
import type { RiverContent } from './content.ts';
import { type Journey, journeyMoves } from './journey.ts';
import { type Machine, done, refuse } from './machine.ts';
import { routeGoal, shortestRoute } from './route.ts';

export type Bank = 'near' | 'far';
export interface Crossing {
  readonly farmer: Bank;
  /** Where every passenger is. */
  readonly banks: readonly Bank[];
}
/** The numbers of the passengers that go along. */
export type Load = readonly number[];

type Rules = Pick<RiverContent['view'], 'items' | 'eats' | 'seats'>;

const across = (bank: Bank): Bank => (bank === 'near' ? 'far' : 'near');
export const startCrossing = ({ items }: Pick<Rules, 'items'>): Crossing => ({
  farmer: 'near',
  banks: items.map(() => 'near'),
});
const row = ({ farmer, banks }: Crossing, load: Load): Crossing => ({
  farmer: across(farmer),
  banks: banks.map((bank, i) => (load.includes(i) ? across(bank) : bank)),
});

/** After the farmer leaves with this load, does anything left behind get eaten? The pair, if so. */
function trouble({ eats }: Rules, { farmer, banks }: Crossing, load: Load) {
  const isLeftBehind = (i: number): boolean => at(banks, i) === farmer && !load.includes(i);
  return eats.find(([hunter, prey]) => isLeftBehind(hunter) && isLeftBehind(prey));
}

/** Every load that fits in the boat: each passenger joins every load so far that still has a seat. */
const loadsFrom = ({ items, seats }: Rules, { farmer, banks }: Crossing): readonly Load[] =>
  range(items.length)
    .filter((i) => at(banks, i) === farmer)
    .reduce<readonly Load[]>(
      (loads, i) => [...loads, ...loads.filter((load) => load.length < seats).map((load) => [...load, i])],
      [[]],
    );

const isAcross = ({ banks }: Crossing): boolean => banks.every((bank) => bank === 'far');

export const shortestCrossings = (rules: Rules, start: Crossing): readonly Load[] | null =>
  shortestRoute<Crossing, Load>(start, {
    isDone: isAcross,
    steps: (now) =>
      loadsFrom(rules, now)
        .filter((load) => !trouble(rules, now, load))
        .map((step) => ({ step, to: row(now, step) })),
    key: ({ farmer, banks }) => [farmer, ...banks].join(),
  });

export function riverMachine({ view }: RiverContent): Machine<Journey<Crossing, Load>, Load, never> {
  const { items, seats, best } = view;
  const name = (i: number): string => `the ${at(items, i)}`;
  return {
    ...journeyMoves<Crossing, Load>({
      start: startCrossing(view),
      take(now, load) {
        if (load.some((i) => at(now.banks, i) !== now.farmer)) return refuse('They are on the other bank.');
        if (new Set(load).size > seats) return refuse(`The boat only holds ${count(seats, 'passenger')}.`);
        const eaten = trouble(view, now, load);
        return eaten
          ? refuse(`Stop! If you leave now, ${name(eaten[0])} eats ${name(eaten[1])}.`)
          : done(row(now, load));
      },
      parse: listOf(wholeNumber(0, items.length - 1)),
    }),
    ...routeGoal<Crossing, Load>({
      isDone: isAcross,
      route: (now) => shortestCrossings(view, now) ?? [],
      say(load, { farmer }, left) {
        const way = farmer === 'far' ? 'back' : 'across';
        const text = load.length > 0 ? `Take ${joined(load.map(name))} ${way}` : `Row ${way} alone`;
        return `${text}. After that, ${count(left, 'crossing')} to go at best.`;
      },
      summary: (moves) =>
        `Everyone is across in ${count(moves, 'crossing')}; the fewest possible is ${best}.`,
    }),
  };
}
