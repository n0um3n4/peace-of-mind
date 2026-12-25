// Small things that the checkers need.
//
// The checkers use none of the app's code for solving or for geometry, on purpose. That way a mistake would have to
// be made twice, in two different ways, before a wrong puzzle could slip through.
import assert from 'node:assert/strict';

export const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
/** 1, 2, 3 ... up to and including `last`. */
export const upTo = (last: number): number[] => range(last).map((i) => i + 1);
export const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
export const ascending = (a: number, b: number): number => a - b;
export const isDifferent = (list: readonly unknown[]): boolean => new Set(list).size === list.length;

/** The value, which has to be there. */
export function must<T>(value: T | null | undefined, what = 'a value'): T {
  assert.ok(value !== null && value !== undefined, `${what} is missing`);
  return value;
}
/** The groups of a pattern in brackets, for a text that has to match it. */
export const groupsIn = (text: string, pattern: RegExp): string[] =>
  must(pattern.exec(text), `${pattern} in “${text}”`)
    .slice(1)
    .map((group: string | undefined) => group ?? '');

export const permutations = <T>(list: readonly T[]): T[][] =>
  list.length < 2
    ? [[...list]]
    : list.flatMap((item, i) => permutations(list.toSpliced(i, 1)).map((rest) => [item, ...rest]));
