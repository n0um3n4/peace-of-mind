// A plain way to find every solution of a puzzle, by trial and error.
import assert from 'node:assert/strict';
import { must } from './basics.ts';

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
