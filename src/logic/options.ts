// What a place could still be, stored as bits: value 1 is bit 1, value 2 is bit 2, value 3 is bit 4, and so on.
import type { Address, KeyedBy } from '../core/address.ts';

/** A set of values, one bit each. Room for 31 values. */
export type Bits = number;

/** The values every place could still have. */
export type Options<A extends Address> = Int32Array & KeyedBy<A>;

/**
 * What one place could still be.
 *
 * `at` would do as well, but this is the innermost step of every solver and runs billions of times. A browser
 * turns a function into fast code for the kinds of list it has seen, and `at` sees every kind there is. This one
 * only ever sees an Int32Array, so it becomes a plain memory read. (Measured: up to twice as fast.)
 */
export const bitsAt = <A extends Address>(options: Options<A>, place: NoInfer<A>): Bits =>
  options[place] ?? 0;

export const isSingle = (bits: Bits): boolean => (bits & (bits - 1)) === 0;
export const bitOf = (value: number): Bits => 1 << (value - 1);
export const valueOf = (bit: Bits): number => 32 - Math.clz32(bit);
export const lowestOf = (bits: Bits): Bits => bits & -bits;
/** All values from 1 to `count`. */
export const upTo = (count: number): Bits => 2 ** count - 1;

/** Yes/no puzzles (shaded or not, line or no line) all use the same two values. */
export const NO = 1;
export const YES = 2;
export const UNSURE = NO | YES;
