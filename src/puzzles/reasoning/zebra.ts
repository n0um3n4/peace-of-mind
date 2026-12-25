import { type Address, at, createAddresses, range } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { type Bits, bitOf, bitsAt, upTo } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { eachOnce, lessThan } from '../../logic/rules.ts';
import { type LocalRule, createSolver } from '../../logic/solver.ts';
import type { Slot } from '../../machines/content.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

/** Something that belongs to one of the houses: "tea", "the red house". What we look for is its house number. */
type Item = Address<'item'>;

/** Each topic can name a person two ways: as who they are ("the tea drinker") and what they do. */
interface Topic {
  readonly label: string;
  readonly items: readonly string[];
  readonly who: (item: string) => string;
  readonly does: (item: string) => string;
}
const TOPICS: readonly Topic[] = [
  {
    label: 'Color',
    items: ['red', 'blue', 'green', 'yellow', 'white'],
    who: (item) => `the person in the ${item} house`,
    does: (item) => `lives in the ${item} house`,
  },
  {
    label: 'Pet',
    items: ['cat', 'dog', 'horse', 'parrot', 'rabbit'],
    who: (item) => `the ${item} owner`,
    does: (item) => `keeps a ${item}`,
  },
  {
    label: 'Drink',
    items: ['coffee', 'juice', 'milk', 'tea', 'water'],
    who: (item) => `the ${item} drinker`,
    does: (item) => `drinks ${item}`,
  },
  {
    label: 'Job',
    items: ['baker', 'nurse', 'painter', 'pilot', 'teacher'],
    who: (item) => `the ${item}`,
    does: (item) => `is the ${item}`,
  },
  {
    label: 'Hobby',
    items: ['chess', 'cycling', 'fishing', 'gardening', 'sailing'],
    who: (item) => `the ${item} fan`,
    does: (item) => `enjoys ${item}`,
  },
];
const PLACES = ['first', 'second', 'third', 'fourth', 'fifth'];

// ---- What a clue says about house numbers ----
// The options of an item are the houses it could belong to, one bit each. So "one house further to the right" is a
// shift by one bit.

const fixedAt = (a: Item, house: Bits, text: string): LocalRule<Item> => ({
  places: [a],
  text,
  prune: (_, cut) => cut(a, house),
});
const sameHouse = (a: Item, b: Item, text: string): LocalRule<Item> => ({
  places: [a, b],
  text,
  prune(options, cut) {
    const both = bitsAt(options, a) & bitsAt(options, b);
    cut(a, both);
    cut(b, both);
  },
});
const nextDoor = (a: Item, b: Item, text: string): LocalRule<Item> => ({
  places: [a, b],
  text,
  prune(options, cut) {
    const beside = (item: Item): Bits => (bitsAt(options, item) << 1) | (bitsAt(options, item) >> 1);
    cut(a, beside(b));
    cut(b, beside(a));
  },
});
const justLeftOf = (a: Item, b: Item, text: string): LocalRule<Item> => ({
  places: [a, b],
  text,
  prune(options, cut) {
    cut(a, bitsAt(options, b) >> 1);
    cut(b, bitsAt(options, a) << 1);
  },
});

type Kind = 'place' | 'same' | 'next' | 'left' | 'before';
interface Clue {
  readonly kind: Kind;
  readonly text: string;
  readonly rule: LocalRule<Item>;
}
/** The clue in words is also the reason it gives in a hint. */
function clue(kind: Kind, words: string, toRule: (reason: string) => LocalRule<Item>): Clue {
  const text = `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
  return { kind, text, rule: toRule(`“${text.replace(/\.$/, '')}”`) };
}

export default definePuzzle({
  board: 'table',
  levels: {
    easy: { houses: 3, topicCount: 3, chain: 0, spare: 1 },
    medium: { houses: 4, topicCount: 4, chain: 1, spare: 0 },
    hard: { houses: 5, topicCount: 5, chain: 4, spare: 0 },
  },
  rules: [
    'Some houses stand in a row, numbered from left to right. Each one has a different value in every category.',
    'Use the clues to work out what belongs to which house.',
  ],
  made: 'The houses are filled in at random and every true statement about them is listed. Statements are dropped one at a time until each remaining clue is needed: take away any one and the puzzle no longer solves.',
  generate(rng, { houses, topicCount, chain, spare }) {
    // Items and fields of the table are both numbered row by row, with one row per topic.
    const items = createAddresses<Item>(topicCount * houses);
    const slots = createAddresses<Slot>(topicCount * houses);
    const rowOf = (place: Item | Slot): number => Math.floor(place / houses);
    const start = items.map(() => upTo(houses));
    return retry(() => {
      const topics = rng
        .sample(TOPICS, topicCount)
        .map((topic) => ({ ...topic, items: rng.sample(topic.items, houses).toSorted() }));
      const secret = topics.flatMap(() => rng.shuffle(range(houses)));
      const topicOf = (item: Item): Topic => at(topics, rowOf(item));
      const nameOf = (item: Item): string => at(topicOf(item).items, item % houses);
      const who = (item: Item): string => topicOf(item).who(nameOf(item));
      const does = (item: Item): string => topicOf(item).does(nameOf(item));

      const cluesAbout = (a: Item, b: Item): Clue[] => {
        const apart = at(secret, b) - at(secret, a);
        const isFirst = rowOf(a) < rowOf(b); // say "next door" and "same house" only once
        const clues: Clue[] = [];
        if (apart === 0 && isFirst) {
          clues.push(clue('same', `${who(a)} ${does(b)}`, (text) => sameHouse(a, b, text)));
        }
        if (Math.abs(apart) === 1 && isFirst) {
          clues.push(clue('next', `${who(a)} lives next door to ${who(b)}`, (text) => nextDoor(a, b, text)));
        }
        if (apart === 1) {
          const words = `${who(a)} lives immediately to the left of ${who(b)}`;
          clues.push(clue('left', words, (text) => justLeftOf(a, b, text)));
        }
        if (apart > 1) {
          const words = `${who(a)} lives somewhere to the left of ${who(b)}`;
          clues.push(clue('before', words, (text) => lessThan(a, b, text)));
        }
        return clues;
      };
      const truths = items.flatMap((a) => {
        const house = at(secret, a);
        const words = `${who(a)} lives in the ${at(PLACES, house)} house`;
        return [
          clue('place', words, (text) => fixedAt(a, bitOf(house + 1), text)),
          ...items.filter((b) => rowOf(b) !== rowOf(a)).flatMap((b) => cluesAbout(a, b)),
        ];
      });
      // Keep only a couple of direct placements: too many and there is nothing left to work out.
      const allowed = { place: 2, same: items.length, next: 6, left: 4, before: 4 } satisfies Record<
        Kind,
        number
      >;
      const pool = Object.entries(allowed).flatMap(([kind, most]) =>
        rng.sample(
          truths.filter((truth) => truth.kind === kind),
          most,
        ),
      );

      const oneEach = topics.map((topic, row) =>
        eachOnce(
          items.filter((item) => rowOf(item) === row),
          `the ${topic.label.toLowerCase()} row`,
        ),
      );
      const prove = (clues: Iterable<Clue>) =>
        createSolver(items, [...oneEach, ...Array.from(clues, ({ rule }) => rule)]).solve(start, { chain });
      const proven = strip(pool, rng, prove);
      if (!proven) return null;
      const { clues: needed, proof } = proven;
      // Extra clues make it easier. They are true as well, so what was proven stays proven.
      const extras = rng.sample(
        pool.filter((truth) => !needed.has(truth)),
        spare,
      );
      const clues = rng.shuffle([...needed, ...extras]);

      const slotOf = (item: Item, house: number): Slot => at(slots, rowOf(item) * houses + house - 1);
      const itemAt = new Map(items.map((item) => [slotOf(item, at(proof.answer, item)), item % houses]));
      const say = (item: Item, house: number): string =>
        `House ${house} has “${nameOf(item)}” for ${topicOf(item).label.toLowerCase()}`;
      return deduced(proof, {
        view: {
          clues: clues.map(({ text }) => ({ text })),
          once: true,
          columns: range(houses).map((i) => `House ${i + 1}`),
          rows: topics.map((topic) => ({ label: topic.label, choices: topic.items })),
        },
        answer: slots.map((slot) => itemAt.get(slot) ?? 0),
        steps: explain(proof, say).map(({ at: item, value: house, text }) => ({
          at: slotOf(item, house),
          value: item % houses,
          text,
        })),
      });
    });
  },
});
