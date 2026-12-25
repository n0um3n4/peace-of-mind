// Ready-made rules for the engine. Most puzzles are just a few of these combined.
//
// None of them knows what kind of places it is about. Which rule, over which places, with which numbers: three
// separate choices.
import { type Address, at } from '../core/address.ts';
import { type Options, bitsAt, isSingle, lowestOf, upTo, valueOf } from './options.ts';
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
