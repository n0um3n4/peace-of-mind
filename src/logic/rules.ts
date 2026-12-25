// Ready-made rules for the engine. Most puzzles are just a few of these combined.
//
// None of them knows what kind of places it is about: `countRule` counts shaded squares, bulbs, stars, sides of
// a loop and mines alike. Which rule, over which places, with which numbers: three separate choices.
import { type Address, at } from '../core/address.ts';
import { type Options, NO, YES, bitsAt, isSingle, lowestOf, upTo, valueOf } from './options.ts';
import type { Cut, LocalRule } from './solver.ts';

/** Each of the values 1..n appears exactly once in these n places (a sudoku row, say). */
export function eachOnce<A extends Address>(places: readonly A[], label: string): LocalRule<A> {
  const all = upTo(places.length);
  return {
    places,
    text: `${label} needs every number exactly once`,
    prune(options, cut) {
      crossOutUsed(places, options, cut, (value) => `${label} already has ${value}`);
      let once = 0;
      let twice = 0;
      for (const place of places) {
        const bits = bitsAt(options, place);
        twice |= once & bits;
        once |= bits;
      }
      if ((once & all) !== all) {
        cut(at(places, 0), 0);
        return;
      }
      const lonely = once & ~twice;
      if (lonely === 0) return;
      for (const place of places) {
        const bit = lowestOf(bitsAt(options, place) & lonely);
        if (bit !== 0 && !isSingle(bitsAt(options, place))) {
          cut(place, bit, () => `${label} has no other place left for ${valueOf(bit)}`);
        }
      }
    },
  };
}

/** A value that is settled in one place is out of the question for the others. */
function crossOutUsed<A extends Address>(
  places: readonly A[],
  options: Options<A>,
  cut: Cut<A>,
  why: (used: number) => string,
): void {
  for (const place of places) {
    const bits = bitsAt(options, place);
    if (!isSingle(bits)) continue;
    for (const other of places) {
      if (other !== place && (bitsAt(options, other) & bits) !== 0) {
        cut(other, ~bits, () => why(valueOf(bits)));
      }
    }
  }
}

/** How many of these yes/no places are "yes", and how many are still open? */
export function tally<A extends Address>(
  options: Options<A>,
  places: readonly A[],
): readonly [yes: number, unsure: number] {
  let yes = 0;
  let unsure = 0;
  for (const place of places) {
    const bits = bitsAt(options, place);
    if (bits === YES) yes++;
    else if (bits !== NO) unsure++;
  }
  return [yes, unsure];
}

/** Every place that is still open gets this answer. */
export function settleOpen<A extends Address>(
  options: Options<A>,
  places: readonly A[],
  answer: typeof NO | typeof YES,
  cut: Cut<A>,
): void {
  for (const place of places) if (!isSingle(bitsAt(options, place))) cut(place, answer);
}

/** Between min and max of these yes/no places are "yes". Covers clues, "at most one" and "at least one". */
export function countRule<A extends Address>(
  places: readonly A[],
  { min = 0, max = Infinity }: { readonly min?: number; readonly max?: number },
  text: string,
): LocalRule<A> {
  return {
    places,
    text,
    prune(options, cut) {
      const [yes, unsure] = tally(options, places);
      if (yes > max || yes + unsure < min) cut(at(places, 0), 0);
      else if (unsure > 0 && yes === max) settleOpen(options, places, NO, cut);
      else if (unsure > 0 && yes + unsure === min) settleOpen(options, places, YES, cut);
    },
  };
}
/** Exactly this many of the places are "yes". */
export const exactly = <A extends Address>(count: number, places: readonly A[], text: string): LocalRule<A> =>
  countRule(places, { min: count, max: count }, text);

/** The value in `small` is less than the value in `large`. */
export const lessThan = <A extends Address>(small: A, large: A, text: string): LocalRule<A> => ({
  places: [small, large],
  text,
  prune(options, cut) {
    const highest = 1 << (31 - Math.clz32(bitsAt(options, large)));
    cut(small, highest - 1);
    const lowest = lowestOf(bitsAt(options, small));
    if (lowest !== 0) cut(large, ~(lowest | (lowest - 1)));
  },
});
