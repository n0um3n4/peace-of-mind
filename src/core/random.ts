// Seeded randomness.
//
// Generators take one of these and never touch Math.random or the clock, which makes every puzzle a pure
// function of its seed: the same seed rebuilds the same puzzle on any machine. That one property is what
// makes share links, the daily puzzle and repeatable tests possible.
//
// One trap to avoid: never call the generator inside a sort comparator. Browsers sort with different
// algorithms, so they would draw a different number of random values and the seed would stop matching.
import { at } from './address.ts';

export interface Rng {
  /** A number from 0 up to, but not including, 1. */
  readonly next: () => number;
  /** A whole number from 0 up to, but not including, limit. */
  readonly int: (limit: number) => number;
  /** A whole number from low to high, both included. */
  readonly between: (low: number, high: number) => number;
  /** True with this probability. */
  readonly chance: (probability: number) => boolean;
  readonly pick: <const T>(list: readonly T[]) => T;
  readonly shuffle: <T>(list: Iterable<T>) => T[];
  readonly sample: <T>(list: Iterable<T>, count: number) => T[];
}

function scramble(value: number): number {
  let mixed = value ^ (value >>> 16);
  mixed = Math.imul(mixed, 0x21f0aaad);
  mixed ^= mixed >>> 15;
  mixed = Math.imul(mixed, 0x735a2d97);
  return (mixed ^ (mixed >>> 15)) >>> 0;
}

export function createRng(seed: string): Rng {
  let hash = 0x9e3779b9;
  for (const letter of seed) hash = scramble(hash ^ (letter.codePointAt(0) ?? 0)) + 0x9e3779b9;
  const start = (n: number): number => scramble(hash + Math.imul(n, 0x9e3779b9));
  // sfc32: small, fast, and good enough that patterns never show in a puzzle.
  let [a, b, c, counter] = [start(1), start(2), start(3), start(4)];
  const next = (): number => {
    const sum = (((a + b) | 0) + counter) | 0;
    counter = (counter + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (((c << 21) | (c >>> 11)) + sum) | 0;
    return (sum >>> 0) / 4294967296;
  };
  for (let warmUp = 0; warmUp < 12; warmUp++) next();

  const int = (limit: number): number => Math.floor(next() * limit);
  const shuffle = <T>(list: Iterable<T>): T[] => {
    const mixed = [...list];
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [mixed[i], mixed[j]] = [at(mixed, j), at(mixed, i)];
    }
    return mixed;
  };
  return {
    next,
    int,
    between: (low, high) => low + int(high - low + 1),
    chance: (probability) => next() < probability,
    pick: (list) => at(list, int(list.length)),
    shuffle,
    sample: (list, count) => shuffle(list).slice(0, count),
  };
}

/**
 * Keep trying until `make` returns something.
 * It counts tries, never time: a time limit would let a slow machine get a different puzzle.
 */
export function retry<T>(make: () => T | null, tries = 20_000): T {
  for (let attempt = 0; attempt < tries; attempt++) {
    const made = make();
    if (made !== null) return made;
  }
  throw new Error(`No valid puzzle in ${tries} tries`);
}
