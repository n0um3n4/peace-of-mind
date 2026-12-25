// Latin squares: an n x n grid where each row and column holds 1..n once.
import { at, range } from './address.ts';
import type { Rng } from './random.ts';

/** Shuffle the rows, columns and symbols of a simple shifted square. Returns a flat list of values. */
export function randomLatin(size: number, rng: Rng): number[] {
  const rows = rng.shuffle(range(size));
  const columns = rng.shuffle(range(size));
  const symbols = rng.shuffle(range(size));
  return rows.flatMap((row) => columns.map((column) => at(symbols, (row + column) % size) + 1));
}
