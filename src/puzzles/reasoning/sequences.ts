// Number sequence rules, shared by "what comes next?" and "which number is wrong?".
//
// Each rule can do two things: build a sequence, and recognize one. Recognizing matters because a list of numbers
// often fits more than one simple rule. If another rule here explains the same numbers but continues differently, the
// question is unfair, and it is thrown away.
import { at, lastOf, range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';

type Numbers = readonly number[];
/** A mistake, and the number it leads to. */
export interface Slip {
  readonly value: number;
  readonly why: string;
}
interface Sequence {
  /** The first `count` numbers. */
  readonly list: (count: number) => Numbers;
  readonly text: string;
  /** Mistakes that people make with this rule in particular. */
  readonly slips?: (shown: Numbers) => readonly Slip[];
}
interface SequenceRule {
  readonly make: (rng: Rng) => Sequence;
  /** The number that comes next, if these numbers follow this rule. */
  readonly next: (list: Numbers) => number | null;
}

const gaps = (list: Numbers): number[] => list.slice(1).map((n, i) => n - at(list, i));
const allEqual = (list: Numbers): boolean => list.every((n) => n === list[0]);
const beforeLast = (list: Numbers): number => at(list, list.length - 2);
const signed = (n: number): string => (n < 0 ? `subtract ${-n}` : `add ${n}`);
const thenAdd = (extra: number): string => (extra === 0 ? '' : `, then ${signed(extra)}`);

const isPrime = (n: number): boolean =>
  n > 1 &&
  range(Math.floor(Math.sqrt(n)) + 1)
    .slice(2)
    .every((divisor) => n % divisor !== 0);
const PRIMES = range(200).filter(isPrime);

/** Builds a sequence by applying a step over and over. `i` counts the steps, `list` is everything so far. */
const grow =
  (first: number, step: (n: number, i: number, list: Numbers) => number) =>
  (count: number): number[] => {
    const list = [first];
    while (list.length < count) list.push(step(lastOf(list), list.length - 1, list));
    return list;
  };

const steady: SequenceRule = {
  make(rng) {
    const by = rng.between(2, 12) * rng.pick([1, 1, -1]);
    // Going down, start high enough to stay above zero for a while.
    const first = rng.between(1, 30) - Math.min(0, by * 9);
    return { list: grow(first, (n) => n + by), text: `Each step is the same: ${signed(by)}.` };
  },
  next: (list) => (allEqual(gaps(list)) ? 2 * lastOf(list) - beforeLast(list) : null),
};

const times: SequenceRule = {
  make(rng) {
    const by = rng.pick([2, 2, 3]);
    const up = grow(rng.between(1, 7), (n) => n * by);
    if (rng.chance(0.7)) return { list: up, text: `Each number is ${by} times the one before.` };
    return {
      list: (count) => up(8).toReversed().slice(0, count),
      text: `Each number is the one before divided by ${by}.`,
    };
  },
  next(list) {
    const [first, second] = [at(list, 0), at(list, 1)];
    const isConstant = list.every((n, i) => i === 0 || n * first === at(list, i - 1) * second);
    const next = (lastOf(list) * second) / first;
    return isConstant && first !== second && Number.isInteger(next) ? next : null;
  },
};

const growingGap: SequenceRule = {
  make(rng) {
    const by = rng.between(1, 5);
    const start = rng.between(1, 8);
    return {
      list: grow(rng.between(1, 20), (n, i) => n + start + i * by),
      text: `The gaps start at ${start} and grow by ${by} each time.`,
    };
  },
  next(list) {
    const steps = gaps(list);
    return allEqual(gaps(steps)) && steps[0] !== steps[1]
      ? lastOf(list) + 2 * lastOf(steps) - beforeLast(steps)
      : null;
  },
};

const squares: SequenceRule = {
  make(rng) {
    const from = rng.between(1, 6);
    const extra = rng.between(-3, 6);
    return {
      list: (count) => range(count).map((i) => (from + i) ** 2 + extra),
      text: `Square the whole numbers from ${from} upwards${thenAdd(extra)}.`,
    };
  },
  next: () => null, // squares have evenly growing gaps, so growingGap already recognizes them
};

const primes: SequenceRule = {
  make(rng) {
    const from = rng.int(12);
    return {
      list: (count) => PRIMES.slice(from, from + count),
      text: 'These are prime numbers in order: each divides only by 1 and itself.',
    };
  },
  next(list) {
    const from = PRIMES.indexOf(at(list, 0));
    const fits = from >= 0 && list.every((n, i) => n === PRIMES[from + i]);
    return fits ? (PRIMES[from + list.length] ?? null) : null;
  },
};

const EVERY_RULE = [steady, times, growingGap, squares, primes];

/** Every next number that some rule here would predict. A fair question has exactly one. */
export const predictions = (list: Numbers): number[] => [
  ...new Set(EVERY_RULE.map((rule) => rule.next(list)).filter((n) => n !== null)),
];
