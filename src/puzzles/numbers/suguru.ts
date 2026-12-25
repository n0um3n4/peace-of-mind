import { type Cell, at } from '../../core/address.ts';
import { createGrid, ownerOf, randomRegions } from '../../core/grid.ts';
import { retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { bitOf, upTo, valueOf } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { eachOnce, noRepeat } from '../../logic/rules.ts';
import { createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { printed, sayNumber } from './shared.ts';

const LARGEST = 5;

export default definePuzzle({
  board: 'numbers',
  levels: {
    easy: { size: 5, chain: 0, least: 7 },
    medium: { size: 6, chain: 0, least: 6 },
    hard: { size: 8, chain: 3, least: 0 },
  },
  rules: [
    'Fill each outlined region with 1 up to the number of squares it has.',
    'Equal numbers never touch, not even at a corner.',
  ],
  made: 'Random regions are drawn and filled in legally. Some region layouts cannot be filled at all, so those are thrown away. Numbers are then removed while the rest can still be deduced.',
  generate(rng, { size, chain, least }) {
    const grid = createGrid(size);
    return retry(() => {
      // Regions want all five squares: small ones side by side run out of numbers that may touch.
      const regions = randomRegions(grid, rng, { min: LARGEST, max: LARGEST, scraps: 'keep' });
      if (!regions) return null;
      const owner = ownerOf(grid.cells, regions);
      const blank = grid.cells.map((cell) => upTo(at(regions, at(owner, cell)).length));
      const solver = createSolver(grid.cells, [
        ...regions.map((region) => eachOnce(region, `the region at ${grid.name(at(region, 0))}`)),
        ...grid.cells.flatMap((a) =>
          at(grid.around, a)
            .filter((b) => b > a)
            .map((b) =>
              noRepeat(
                [a, b],
                'equal numbers cannot touch',
                (used) => `a touching square already has ${used}`,
              ),
            ),
        ),
      ]);
      const built = solver.build(blank, rng, { budget: 300 });
      if (!built) return null;
      const answer = Array.from(built, valueOf);
      const proven = strip(
        grid.cells,
        rng,
        (shown: ReadonlySet<Cell>) =>
          solver.solve(
            grid.cells.map((cell) => (shown.has(cell) ? bitOf(at(answer, cell)) : at(blank, cell))),
            { chain, obvious: (cell) => (shown.has(cell) ? null : 'its region has only this square') },
          ),
        least,
      );
      if (!proven) return null;
      return deduced(proven.proof, {
        view: {
          width: size,
          height: size,
          max: LARGEST,
          regions: owner,
          tint: true,
          given: printed(answer, grid.cells, proven.clues),
        },
        answer: proven.proof.answer,
        steps: explain(proven.proof, sayNumber(grid)),
      });
    });
  },
});
