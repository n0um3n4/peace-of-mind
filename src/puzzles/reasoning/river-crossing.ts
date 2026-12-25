import { at, range } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { riverMachine, shortestCrossings, startCrossing } from '../../machines/river.ts';
import { playable } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

/** Who eats what. Any mix of these makes a story that reads sensibly. */
const EATS: ReadonlyMap<string, readonly string[]> = new Map([
  ['wolf', ['goat', 'hen', 'rabbit']],
  ['fox', ['hen', 'rabbit', 'duck']],
  ['goat', ['cabbage', 'lettuce', 'roses']],
  ['hen', ['corn', 'worms']],
  ['duck', ['corn', 'lettuce']],
  ['rabbit', ['carrots', 'lettuce', 'cabbage']],
  ['cat', ['fish', 'mouse']],
  ['mouse', ['cheese', 'corn']],
  ['dog', ['sausage']],
]);
const EVERYTHING = [...new Set([...EATS.keys(), ...[...EATS.values()].flat()])];

export default definePuzzle({
  board: 'river',
  levels: {
    easy: { count: 3, seats: 1, least: 7, most: 7 },
    medium: { count: 4, seats: 2, least: 5, most: 9 },
    hard: { count: 5, seats: 2, least: 7, most: 15 },
  },
  rules: [
    'Take everything across the river. Only the farmer can row.',
    'The boat holds the farmer and the number of passengers shown.',
    'Some things eat others if they are left together without the farmer. The list says which.',
  ],
  made: 'Passengers are drawn at random from a small farmyard of who-eats-what. The program explores every safe position, keeps only mixes that can be done, and records the fewest crossings.',
  generate(rng, { count, seats, least, most }) {
    return retry(() => {
      const items = rng.sample(EVERYTHING, count);
      const eats = range(count).flatMap((a) =>
        range(count)
          .filter((b) => EATS.get(at(items, a))?.includes(at(items, b)))
          .map((b) => [a, b] as const),
      );
      if (eats.length < count - 1) return null;
      const route = shortestCrossings({ items, eats, seats }, startCrossing({ items }));
      if (!route || route.length < least || route.length > most) return null;
      const content = { view: { items, eats, seats, best: route.length } };
      return playable(riverMachine(content), content);
    });
  },
});
