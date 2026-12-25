// Ready-made rules for the engine. Most puzzles are just a few of these combined.
//
// None of them knows what kind of places it is about: `countRule` counts shaded squares, bulbs, stars, sides of
// a loop and mines alike. Which rule, over which places, with which numbers: three separate choices.
import { type Address, type Table, at } from '../core/address.ts';
import { type Joiner, type Lattice, createJoiner } from '../core/lattice.ts';
import type { Link } from '../core/address.ts';
import {
  type Bits,
  type Options,
  NO,
  YES,
  bitOf,
  bitsAt,
  isSingle,
  lowestOf,
  upTo,
  valueOf,
} from './options.ts';
import type { BoardRule, Cut, LocalRule } from './solver.ts';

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

/** No value repeats in these places, but not every value has to appear. */
export const noRepeat = <A extends Address>(
  places: readonly A[],
  text: string,
  why: (used: number) => string = () => text,
): LocalRule<A> => ({
  places,
  text,
  prune: (options, cut) => crossOutUsed(places, options, cut, why),
});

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
export const notBoth = <A extends Address>(a: A, b: A, text: string): LocalRule<A> =>
  countRule([a, b], { max: 1 }, text);

/**
 * These places must match one row of a table of allowed value lists (cage sums, equations, words).
 * `why` can say more than `text`: it is told how many rows still fit, and which one was the last of them.
 */
export function matchesOne<A extends Address>(
  places: readonly A[],
  rows: readonly (readonly number[])[],
  text: string,
  why?: (fitting: number, last: number) => string,
): LocalRule<A> {
  const width = places.length;
  // All rows one after the other in a single block of memory, because this is scanned over and over.
  const table = new Int32Array(rows.length * width);
  rows.forEach((row, y) => row.forEach((value, x) => (table[y * width + x] = bitOf(value))));
  const now = new Int32Array(width);
  const seen = new Int32Array(width);
  return {
    places,
    text,
    prune(options, cut) {
      places.forEach((place, i) => (now[i] = bitsAt(options, place)));
      seen.fill(0);
      let fitting = 0;
      let last = 0;
      nextRow: for (let row = 0; row < table.length; row += width) {
        for (let i = 0; i < width; i++) if (((table[row + i] ?? 0) & (now[i] ?? 0)) === 0) continue nextRow;
        for (let i = 0; i < width; i++) seen[i] = (seen[i] ?? 0) | (table[row + i] ?? 0);
        fitting++;
        last = row / width;
      }
      const reason = why && (() => why(fitting, last));
      places.forEach((place, i) => cut(place, seen[i] ?? 0, reason));
    },
  };
}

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

/** Every place decided as `answer` stays joined through places that could still be `answer`. */
export function allJoined<A extends Address>(
  neighbors: Table<A, readonly A[]>,
  places: readonly A[],
  answer: Bits,
  text: string,
): BoardRule<A> {
  const visited: Options<A> = new Int32Array(places.length);
  let visit = 0;
  return {
    whole: true,
    text,
    broken(options) {
      const wanted = places.filter((place) => bitsAt(options, place) === answer);
      const start = wanted.at(-1);
      if (start === undefined) return false;
      visit++;
      visited[start] = visit;
      const stack = [start];
      let found = 1;
      for (let place = stack.pop(); place !== undefined; place = stack.pop()) {
        for (const next of at(neighbors, place)) {
          if (visited[next] === visit || (bitsAt(options, next) & answer) === 0) continue;
          visited[next] = visit;
          if (options[next] === answer) found++;
          stack.push(next);
        }
      }
      return found < wanted.length;
    },
  };
}

// ---- Rules for lines ----

/** Lines never branch or stop dead: each point has 0 or 2 of its links drawn. */
export const passThrough = <A extends Address>(links: readonly A[]): LocalRule<A> => ({
  places: links,
  text: 'a loop never branches or stops dead',
  prune(options, cut) {
    const [yes, unsure] = tally(options, links);
    if (yes > 2 || (yes === 1 && unsure === 0)) cut(at(links, 0), 0);
    else if (unsure > 0 && yes === 2) settleOpen(options, links, NO, cut);
    else if (unsure === 1) settleOpen(options, links, yes === 1 ? YES : NO, cut);
  },
});

/**
 * Only one loop, and it may close only when nothing is left outside it. `leftOut` tells whether something
 * other than a line would be: a circle or a number that the loop has to pass.
 */
export function singleLoop<P extends Address, A extends Address>(
  lattice: Lattice<P>,
  leftOut: (options: Options<A | Link>, onLoop: (point: P) => boolean) => boolean = () => false,
): BoardRule<A | Link> {
  const { points, links, ends } = lattice;
  const joiner: Joiner<P> = createJoiner(points.cells);
  return {
    whole: true,
    text: 'the loop would close too early and leave something outside',
    broken(options) {
      joiner.reset();
      let closedAt: P | null = null;
      const drawn = links.filter((link) => bitsAt(options, link) === YES);
      for (const link of drawn) {
        const [a, b] = at(ends, link);
        if (joiner.join(a, b)) continue;
        if (closedAt !== null) return true;
        closedAt = a;
      }
      if (closedAt === null) return false;
      const loop = joiner.find(closedAt);
      const onLoop = (point: P): boolean => joiner.find(point) === loop;
      return drawn.some((link) => !onLoop(at(ends, link)[0])) || leftOut(options, onLoop);
    },
  };
}
