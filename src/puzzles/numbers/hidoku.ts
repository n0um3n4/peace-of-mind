import { type Cell, at, createAddresses, lastOf } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import type { Rng } from '../../core/random.ts';
import { type Rank, solveChain } from '../../logic/chain-solver.ts';
import { strip } from '../../logic/craft.ts';
import { explain } from '../../logic/proof.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { sayNumber } from './shared.ts';

/**
 * A random path through every square, moving like a chess king.
 * We start from a plain snake and apply "backbites": join the end of the path to a random neighbor and drop
 * the link that would close a ring. The path stays complete at every step, so this never gets stuck.
 */
function randomPath(grid: Grid, rng: Rng): readonly Cell[] {
  let path = grid.rows.flatMap((row, y) => (y % 2 === 1 ? row.toReversed() : row));
  for (let i = 0; i < grid.size * 12; i++) {
    if (rng.chance(0.5)) path = path.toReversed();
    const target = path.indexOf(rng.pick(at(grid.around, lastOf(path))));
    if (target < path.length - 2)
      path = [...path.slice(0, target + 1), ...path.slice(target + 1).toReversed()];
  }
  return path;
}

export default definePuzzle({
  board: 'numbers',
  levels: {
    easy: { size: 5, keep: 0.45 },
    medium: { size: 6, keep: 0.35 },
    hard: { size: 8, keep: 0 },
  },
  rules: [
    'Fill every square so that the numbers form one chain, starting from 1.',
    'Each number touches the next one by a side or a corner.',
    'The first and last numbers are circled.',
  ],
  made: 'A random path that visits every square is numbered from start to finish. Numbers are then removed for as long as the missing ones can still be placed one at a time.',
  generate(rng, { size, keep }) {
    const grid = createGrid(size);
    const path = randomPath(grid, rng);
    const ranks = createAddresses<Rank>(grid.size);
    const ends = [at(ranks, 0), lastOf(ranks)];
    const givenFor = (shown: ReadonlySet<Rank>): ReadonlyMap<Rank, Cell> =>
      new Map(
        ranks.filter((rank) => shown.has(rank) || ends.includes(rank)).map((rank) => [rank, at(path, rank)]),
      );
    const least = Math.ceil(grid.size * keep);
    const proven = strip(ranks.slice(1, -1), rng, (shown) => solveChain(grid, givenFor(shown)), least);
    if (!proven) throw new Error('A chain with every number printed is always solved');
    const { answer } = proven.proof;
    const given = new Set(givenFor(proven.clues).values());
    return deduced(proven.proof, {
      view: {
        width: size,
        height: size,
        max: grid.size,
        circles: ends.map((rank) => at(path, rank)),
        given: grid.cells.map((cell) => (given.has(cell) ? String(at(answer, cell)) : null)),
      },
      answer,
      steps: explain(proven.proof, sayNumber(grid)),
    });
  },
});
