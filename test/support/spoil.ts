// Who checks the checkers?
//
// A check that never fails is worth nothing, and nobody would notice. So every checker is also handed a puzzle with
// one thing wrong and has to complain about it.
import type { Rng } from '../../src/core/random.ts';
import type { Setup } from '../../src/machines/content.ts';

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

/** What a puzzle claims: its answer or, where any way will do, the fewest moves (or how it was mixed up). */
function claimsOf({ board, content }: Setup): Leaf[] {
  if ('answer' in content) return leavesIn(content.answer, ['content', 'answer']);
  const { view } = content;
  if ('best' in view && view.best !== null) return [{ path: ['content', 'view', 'best'], value: view.best }];
  if ('trail' in view) return leavesIn(view.trail, ['content', 'view', 'trail']);
  if ('target' in view) return leavesIn(view.target, ['content', 'view', 'target']);
  throw new Error(`Nothing is known about the claims of ${board}`);
}

/** Not just another way to write the same thing: 0.70710678 and 0.707106781 are one position. */
const isDifferent = (a: Leaf['value'], b: Leaf['value']): boolean =>
  typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) > 0.01 : typeof a === typeof b && a !== b;

/** The same puzzle, except that one of its claims is wrong. */
export function spoil(setup: Setup, rng: Rng): Setup {
  const claims = claimsOf(setup);
  const { path, value } = rng.pick(claims);
  // Wrong but plausible is best: exchange it for another value that this puzzle uses as well.
  const others = claims.map((claim) => claim.value).filter((other) => isDifferent(other, value));
  const nonsense = typeof value === 'number' ? value + 1 : `${value}X`;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a number is still a number, a text still a text
  return replaceIn(setup, path, others.length > 0 ? rng.pick(others) : nonsense) as Setup;
}
