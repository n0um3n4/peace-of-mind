// Who checks the checkers?
//
// A check that never fails is worth nothing, and nobody would notice. So every checker is also handed a puzzle with
// one thing wrong and has to complain about it.

interface Leaf {
  readonly path: readonly string[];
  readonly value: string | number;
}
/** Every number and every text in this data, with the way to it. */
export function leavesIn(data: unknown, path: readonly string[] = []): Leaf[] {
  if (typeof data === 'number' || typeof data === 'string') return [{ path, value: data }];
  if (typeof data !== 'object' || data === null) return [];
  return Object.entries(data).flatMap(([key, value]) => leavesIn(value, [...path, key]));
}
/** The same data with one thing exchanged. */
export function replaceIn(data: unknown, [key, ...rest]: readonly string[], value: unknown): unknown {
  if (key === undefined) return value;
  const replace = (item: unknown, name: string): unknown =>
    name === key ? replaceIn(item, rest, value) : item;
  if (Array.isArray(data)) return data.map((item, i) => replace(item, String(i)));
  if (typeof data !== 'object' || data === null) return data;
  return Object.fromEntries(Object.entries(data).map(([name, item]) => [name, replace(item, name)]));
}
