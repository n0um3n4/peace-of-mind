// A solver for one long chain of numbers through a grid.
//
// The chain can have 64 numbers, more than the 31 options per place of the shared engine. So this one turns
// the question round: not "which numbers could this square have?" but "in which squares could this number be?"
import { type Address, type Cell, at, createAddresses } from '../core/address.ts';
import type { Grid } from '../core/grid.ts';
import { type Finding, prove } from './proof.ts';
import { IMPOSSIBLE, type Verdict } from './solver.ts';

/** A place in the chain: 0 for the number 1, and so on. */
export type Rank = Address<'rank'>;

/** `given` tells where the printed numbers are. */
export function solveChain(grid: Grid, given: ReadonlyMap<Rank, Cell>): Verdict<Cell> {
  const ranks = createAddresses<Rank>(grid.size);
  const could = ranks.map(() => new Set(grid.cells));
  const cellOf = new Map<Rank, Cell>();
  const rankOf = new Map<Cell, Rank>();
  const found: Finding<Cell>[] = [];
  const place = (rank: Rank, cell: Cell, why?: string): void => {
    cellOf.set(rank, cell);
    rankOf.set(cell, rank);
    could[rank] = new Set([cell]);
    if (why !== undefined) found.push({ place: cell, value: rank + 1, why });
  };
  for (const [rank, cell] of given) place(rank, cell);

  for (let changed = true; changed;) {
    changed = false;
    for (const rank of ranks) {
      if (cellOf.has(rank)) continue;
      const cells = at(could, rank);
      const before = cells.size;
      const beside = [rank - 1, rank + 1].flatMap((other) => could[other] ?? []);
      for (const cell of cells) {
        const connects = beside.every((others) => at(grid.around, cell).some((near) => others.has(near)));
        if (rankOf.has(cell) || !connects) cells.delete(cell);
      }
      if (cells.size < before) changed = true;
      const [only] = cells;
      if (only === undefined) return IMPOSSIBLE;
      if (cells.size === 1) {
        const touching = [rank, rank + 2].filter((other) => other >= 1 && other <= grid.size).join(' and ');
        place(rank, only, `it is the only free square that can connect to ${touching}`);
        changed = true;
      }
    }
    if (changed) continue;
    for (const cell of grid.cells) {
      if (rankOf.has(cell)) continue;
      const fits = ranks.filter((rank) => !cellOf.has(rank) && at(could, rank).has(cell));
      const [only] = fits;
      if (only === undefined) return IMPOSSIBLE;
      if (fits.length === 1) {
        place(only, cell, 'no other missing number can reach this square');
        changed = true;
        break;
      }
    }
  }
  const answer = grid.cells.map((cell) => rankOf.get(cell)).filter((rank) => rank !== undefined);
  if (answer.length === grid.size)
    return prove<Cell>(
      answer.map((rank) => rank + 1),
      () => found,
    );
  const unclear = grid.cells.filter((cell) => !rankOf.has(cell));
  return { status: 'stuck', options: new Int32Array(grid.size), unclear };
}
