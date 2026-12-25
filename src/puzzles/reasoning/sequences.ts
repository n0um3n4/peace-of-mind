// Number sequence rules, shared by "what comes next?" and "which number is wrong?".
//
// Each rule can do two things: build a sequence, and recognize one. Recognizing matters because a list of numbers
// often fits more than one simple rule. If another rule here explains the same numbers but continues differently, the
// question is unfair, and it is thrown away.
import { at, lastOf, range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import type { Markup } from '../../machines/content.ts';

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
/** Every second number, starting at the first or at the second. */
const everySecond = (list: Numbers, start: 0 | 1): number[] => list.filter((_, i) => i % 2 === start);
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

const cubes: SequenceRule = {
  make(rng) {
    const from = rng.between(1, 3);
    const extra = rng.between(-3, 5);
    return {
      list: (count) => range(count).map((i) => (from + i) ** 3 + extra),
      text: `Cube the whole numbers from ${from} upwards${thenAdd(extra)}.`,
    };
  },
  next(list) {
    const first = gaps(list);
    const second = gaps(first);
    const third = gaps(second);
    if (third.length < 2 || !allEqual(third) || third[0] === 0) return null;
    return lastOf(list) + lastOf(first) + lastOf(second) + lastOf(third);
  },
};

const sumOfTwo: SequenceRule = {
  make(rng) {
    const [first, second] = [rng.between(1, 8), rng.between(2, 9)];
    return {
      list: grow(first, (n, i, list) => (i === 0 ? second : n + beforeLast(list))),
      text: 'Each number is the sum of the two before it.',
    };
  },
  next(list) {
    const isSum = list.every((n, i) => i < 2 || n === at(list, i - 1) + at(list, i - 2));
    return list.length > 3 && isSum ? lastOf(list) + beforeLast(list) : null;
  },
};

const timesPlus: SequenceRule = {
  make(rng) {
    const by = rng.pick([2, 2, 3]);
    const extra = rng.pick([-2, -1, 1, 2, 3, 4, 5]);
    return {
      list: grow(rng.between(3, 9), (n) => n * by + extra),
      text: `Multiply by ${by}, then ${signed(extra)}.`,
      slips: (shown) => [
        { value: lastOf(shown) * by, why: `That multiplies by ${by} but forgets to ${signed(extra)}.` },
      ],
    };
  },
  next(list) {
    const [first, second, third] = [at(list, 0), at(list, 1), at(list, 2)];
    const by = (third - second) / (second - first);
    const extra = second - by * first;
    const fits = list.every((n, i) => i === 0 || n === at(list, i - 1) * by + extra);
    return Number.isInteger(by) && by > 1 && fits ? lastOf(list) * by + extra : null;
  },
};

interface NumberStep {
  readonly name: string;
  readonly apply: (n: number) => number;
}
const adding = (by: number): NumberStep => ({ name: signed(by), apply: (n) => n + by });
const multiplying = (by: number): NumberStep => ({ name: `multiply by ${by}`, apply: (n) => n * by });
/** The step that turns the first number of every pair into the second, if there is one. */
function stepBetween(pairs: readonly (readonly [number, number])[]): NumberStep | null {
  const [from, to] = at(pairs, 0);
  const candidates = [adding(to - from), ...(Number.isInteger(to / from) ? [multiplying(to / from)] : [])];
  return candidates.find((step) => pairs.every(([a, b]) => step.apply(a) === b)) ?? null;
}

const twoSteps: SequenceRule = {
  make(rng) {
    const one = adding(rng.between(1, 9));
    const other = rng.chance(0.6) ? multiplying(2) : adding(-rng.between(1, 6));
    const stepAt = (i: number): NumberStep => (i % 2 === 0 ? one : other);
    return {
      list: grow(rng.between(3, 12) + 6, (n, i) => stepAt(i).apply(n)),
      text: `Two steps take turns: ${one.name}, then ${other.name}.`,
      slips: (shown) => [
        {
          value: stepAt(shown.length).apply(lastOf(shown)),
          why: 'That uses the wrong one of the two alternating steps.',
        },
      ],
    };
  },
  next(list) {
    if (list.length < 6) return null;
    const pairs = list.slice(1).map((n, i) => [at(list, i), n] as const);
    const steps = [0, 1].map((start) => stepBetween(pairs.filter((_, i) => i % 2 === start)));
    if (steps.includes(null)) return null;
    return at(steps, (list.length - 1) % 2)?.apply(lastOf(list)) ?? null;
  },
};

const woven: SequenceRule = {
  make(rng) {
    const [a, b] = [rng.between(1, 20), rng.between(30, 60)];
    const [stepA, stepB] = [rng.between(2, 9), rng.pick([-5, -4, -3, -2, 2, 3, 4, 5])];
    const start = (from: number, by: number): string => `${from}, ${from + by}, ${from + 2 * by} and so on`;
    return {
      list: (count) =>
        range(count).map((i) => (i % 2 === 0 ? a + (i / 2) * stepA : b + ((i - 1) / 2) * stepB)),
      text: `Two sequences are woven together: one goes ${start(a, stepA)}, the other ${start(b, stepB)}.`,
      slips: (shown) => [
        {
          value: lastOf(shown) + (shown.length % 2 === 0 ? stepB : stepA),
          why: 'That continues from the last number shown, but it belongs to the other sequence.',
        },
      ],
    };
  },
  next(list) {
    if (list.length < 6) return null;
    const strands = [everySecond(list, 0), everySecond(list, 1)];
    if (!strands.every((strand) => allEqual(gaps(strand)))) return null;
    const due = at(strands, list.length % 2);
    return 2 * lastOf(due) - beforeLast(due);
  },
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

const EVERY_RULE = [steady, times, growingGap, squares, cubes, sumOfTwo, timesPlus, twoSteps, woven, primes];

/** Which rules a level uses, and how many numbers it shows. */
export const SEQUENCE_LEVELS = {
  easy: { rules: [steady, times, growingGap], shown: 5 },
  medium: { rules: [growingGap, squares, sumOfTwo, timesPlus, primes], shown: 6 },
  hard: { rules: [cubes, sumOfTwo, timesPlus, twoSteps, woven], shown: 6 },
};

/** Every next number that some rule here would predict. A fair question has exactly one. */
export const predictions = (list: Numbers): number[] => [
  ...new Set(EVERY_RULE.map((rule) => rule.next(list)).filter((n) => n !== null)),
];

export const showTerms = (terms: readonly (string | number)[]): Markup =>
  `<div class="terms">${terms.map((term) => `<span${term === '?' ? ' class="gap"' : ''}>${term}</span>`).join('')}</div>`;
