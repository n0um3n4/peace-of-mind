// Two plain ways to find every solution of a puzzle, by trial and error.
import assert from 'node:assert/strict';
import { must, range } from './basics.ts';

/** What has been filled in so far. Null is an empty square. */
export type Values = readonly (number | null)[];
/** The values that each square could have. A single one means that it is printed. */
export type Domains = readonly (readonly number[])[];

/** Two solutions already mean that the puzzle is broken, so there is no need to look for more. */
const ENOUGH = 2;

/** The one thing that matters most: there is exactly one solution, and it is the stored one. */
export function isOnlySolution(solutions: readonly unknown[], answer: unknown): void {
  assert.equal(
    solutions.length,
    1,
    `has exactly one solution, not ${solutions.length > 1 ? 'several' : 'none'}`,
  );
  assert.deepEqual(solutions[0], answer, 'and that is the stored answer');
}

export interface Rules {
  /** Did filling in this square break a rule? */
  readonly broken: (values: Values, square: number) => boolean;
  /** For rules that can only be judged at the very end. */
  readonly finished?: (values: Values) => boolean;
  /** Where to guess first when nothing is forced. Higher numbers go first. */
  readonly first?: (values: Values, square: number) => number;
}

/** Fills in what is forced. When nothing is, guesses, and takes the guess back if it leads nowhere. */
export function solutionsOf(
  domains: Domains,
  { broken, finished = () => true, first = () => 0 }: Rules,
): number[][] {
  const values = domains.map((domain) => (domain.length === 1 ? must(domain[0]) : null));
  if (values.some((value, square) => value !== null && broken(values, square))) return [];
  const open = domains.flatMap((domain, square) => (domain.length > 1 ? [square] : []));
  const left = domains.map((domain) => domain.length); // how many values still fit, when last looked at
  const solutions: number[][] = [];
  let guesses = 0;

  const fits = (square: number): number[] =>
    must(domains[square]).filter((value) => {
      values[square] = value;
      const isFine = !broken(values, square);
      values[square] = null;
      return isFine;
    });

  /** Returns the squares it has filled in, and whether it ran into a dead end. */
  function settle(): { readonly filled: readonly number[]; readonly isDead: boolean } {
    const filled: number[] = [];
    const waiting = new Set(open);
    for (const square of waiting) {
      waiting.delete(square);
      if (values[square] !== null) continue;
      const [only, ...more] = fits(square);
      if (only === undefined) return { filled, isDead: true };
      left[square] = more.length + 1;
      if (more.length > 0) continue;
      values[square] = only;
      filled.push(square);
      for (const next of open) if (values[next] === null) waiting.add(next);
    }
    return { filled, isDead: false };
  }

  function search(): void {
    const { filled, isDead } = settle();
    if (!isDead) {
      let best = -1;
      let highest = -Infinity;
      for (const square of open) {
        if (values[square] !== null) continue;
        const score = first(values, square) - must(left[square]);
        if (score > highest) [best, highest] = [square, score];
      }
      if (best < 0) {
        if (finished(values)) solutions.push(values.map((value) => must(value)));
      } else {
        for (const value of must(domains[best])) {
          assert.ok(++guesses < 200_000, 'trial and error is taking too long');
          values[best] = value;
          if (!broken(values, best)) search();
          values[best] = null;
          if (solutions.length >= ENOUGH) break;
        }
      }
    }
    for (const square of filled) values[square] = null;
  }
  search();
  return solutions;
}

/** Squares that depend on each other, with every combination of values that they could have. */
export interface Tie {
  readonly cells: readonly number[];
  readonly allowed: readonly (readonly number[])[];
}

/**
 * Trying values one at a time drowns when nothing is printed in the grid and everything hangs on cages or signs. So
 * here every cage and every sign is written out as a list of what it allows. Two facts do the work: a value that is
 * in none of the remaining combinations is impossible, and a combination that uses an impossible value is gone.
 *
 * In each of the `sets` (rows, columns, boxes) every value appears exactly once.
 */
export function solutionsWithTies(
  domains: Domains,
  sets: readonly (readonly number[])[],
  ties: readonly Tie[],
): number[][] {
  // The values that a square could still have, one bit each.
  const bitsOf = (list: readonly number[]): number => list.reduce((bits, value) => bits | (1 << value), 0);
  const has = (bits: number | undefined, value: number): boolean => ((must(bits) >> value) & 1) === 1;
  const everything = bitsOf(domains.flat());
  const solutions: number[][] = [];
  let guesses = 0;

  /** Crosses out what is impossible until nothing changes. False means a dead end. */
  function narrow(squares: number[], lists: Tie['allowed'][]): boolean {
    let hasChanged = true;
    const keep = (i: number, bits: number): boolean => {
      const [before, after] = [must(squares[i]), must(squares[i]) & bits];
      if (after !== before) hasChanged = true;
      squares[i] = after;
      return after !== 0;
    };
    const narrowSet = (set: readonly number[]): boolean => {
      for (const i of set) {
        const bits = must(squares[i]);
        const isSettled = (bits & (bits - 1)) === 0;
        if (isSettled && !set.every((other) => other === i || keep(other, ~bits))) return false;
      }
      let [once, twice] = [0, 0];
      for (const i of set) [once, twice] = [once | must(squares[i]), twice | (once & must(squares[i]))];
      if (once !== everything) return false; // some value has no place left
      // A value that only one square could take has to go there.
      return set.every((i) => (must(squares[i]) & ~twice) === 0 || keep(i, ~twice));
    };
    const narrowTie = ({ cells }: Tie, t: number): boolean => {
      const list = must(lists[t]).filter((combination) =>
        combination.every((value, n) => has(squares[must(cells[n])], value)),
      );
      lists[t] = list;
      return cells.every((cell, n) => keep(cell, bitsOf(list.map((combination) => must(combination[n])))));
    };
    while (hasChanged) {
      hasChanged = false;
      if (!sets.every(narrowSet) || !ties.every(narrowTie)) return false;
    }
    return true;
  }

  function search(squares: number[], lists: Tie['allowed'][]): void {
    if (!narrow(squares, lists)) return;
    const choices = domains.map((domain, i) => domain.filter((value) => has(squares[i], value)));
    const unclear = choices.flatMap((values, i) => (values.length > 1 ? [{ i, values }] : []));
    if (unclear.length === 0) {
      solutions.push(choices.map(([value]) => must(value)));
      return;
    }
    const best = unclear.reduce((a, b) => (b.values.length < a.values.length ? b : a));
    for (const value of best.values) {
      if (solutions.length >= ENOUGH) return;
      assert.ok(++guesses < 20_000, 'trial and error is taking too long');
      search(squares.with(best.i, 1 << value), [...lists]);
    }
  }
  search(
    domains.map(bitsOf),
    ties.map(({ allowed }) => allowed),
  );
  return solutions;
}

/** Every way to put `length` of these values in a row. `isAllowed` is asked about each beginning, too. */
export const combinations = (
  values: readonly number[],
  length: number,
  isAllowed: (beginning: readonly number[]) => boolean,
): number[][] =>
  range(length).reduce<number[][]>(
    (lists) => lists.flatMap((list) => values.map((value) => [...list, value]).filter(isAllowed)),
    [[]],
  );
