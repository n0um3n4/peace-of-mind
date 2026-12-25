// Tables of number lists used by cages, runs and equations.
import { range } from './address.ts';

const known = new Map<string, readonly (readonly number[])[]>();

/** Every ordered way to write `total` as `length` different digits from 1 to 9. */
export function sumLists(length: number, total: number): readonly (readonly number[])[] {
  const key = `${length}:${total}`;
  const ready = known.get(key);
  if (ready) return ready;
  const lists: number[][] = [];
  const extend = (list: readonly number[], left: number): void => {
    if (list.length === length) {
      if (left === 0) lists.push([...list]);
      return;
    }
    for (let digit = 1; digit <= Math.min(9, left); digit++) {
      if (!list.includes(digit)) extend([...list, digit], left - digit);
    }
  };
  extend([], total);
  known.set(key, lists);
  return lists;
}

/** Every list of `length` values from 1..top that passes `test`. */
export function listsWhere(
  length: number,
  top: number,
  test: (list: readonly number[]) => boolean,
): number[][] {
  const lists: number[][] = [];
  const extend = (list: readonly number[]): void => {
    if (list.length === length) {
      if (test(list)) lists.push([...list]);
      return;
    }
    for (const n of range(top)) extend([...list, n + 1]);
  };
  extend([]);
  return lists;
}
