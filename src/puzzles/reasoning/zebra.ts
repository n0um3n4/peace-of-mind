import type { Address } from '../../core/address.ts';
import { type Bits, bitsAt } from '../../logic/options.ts';
import type { LocalRule } from '../../logic/solver.ts';

/** Something that belongs to one of the houses: "tea", "the red house". What we look for is its house number. */
type Item = Address<'item'>;

/** Each topic can name a person two ways: as who they are ("the tea drinker") and what they do. */
interface Topic {
  readonly label: string;
  readonly items: readonly string[];
  readonly who: (item: string) => string;
  readonly does: (item: string) => string;
}
export const TOPICS: readonly Topic[] = [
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
export const PLACES = ['first', 'second', 'third', 'fourth', 'fifth'];

// ---- What a clue says about house numbers ----
// The options of an item are the houses it could belong to, one bit each. So "one house further to the right" is a
// shift by one bit.

export const fixedAt = (a: Item, house: Bits, text: string): LocalRule<Item> => ({
  places: [a],
  text,
  prune: (_, cut) => cut(a, house),
});
export const sameHouse = (a: Item, b: Item, text: string): LocalRule<Item> => ({
  places: [a, b],
  text,
  prune(options, cut) {
    const both = bitsAt(options, a) & bitsAt(options, b);
    cut(a, both);
    cut(b, both);
  },
});
export const nextDoor = (a: Item, b: Item, text: string): LocalRule<Item> => ({
  places: [a, b],
  text,
  prune(options, cut) {
    const beside = (item: Item): Bits => (bitsAt(options, item) << 1) | (bitsAt(options, item) >> 1);
    cut(a, beside(b));
    cut(b, beside(a));
  },
});
export const justLeftOf = (a: Item, b: Item, text: string): LocalRule<Item> => ({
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
export function clue(kind: Kind, words: string, toRule: (reason: string) => LocalRule<Item>): Clue {
  const text = `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
  return { kind, text, rule: toRule(`“${text.replace(/\.$/, '')}”`) };
}
