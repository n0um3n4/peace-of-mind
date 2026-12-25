import { type Address, type Cell, type Table, at, createAddresses } from '../../core/address.ts';
import { type Grid, createGrid, groupsOf } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { repair } from '../../logic/craft.ts';
import { YES, bitsAt } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { exactly, notBoth } from '../../logic/rules.ts';
import { type Rule, type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure, toMark } from './shared.ts';

/** Every star stands for the region that grows around it. */
type Star = Address<'star'>;

/** Grow one region outwards from every star until the grid is covered. */
function growRegions(grid: Grid, rng: Rng, stars: Table<Star, Cell>): Table<Cell, Star> {
  const owner = new Map(createAddresses<Star>(stars.length).map((star) => [at(stars, star), star]));
  while (owner.size < grid.size) {
    const cell = rng.pick(grid.cells);
    const next = at(grid.sides, cell)
      .map((other) => owner.get(other))
      .filter((star) => star !== undefined);
    if (!owner.has(cell) && next.length > 0) owner.set(cell, rng.pick(next));
  }
  return grid.cells.map((cell) => owner.get(cell)).filter((star) => star !== undefined);
}

export default definePuzzle({
  board: 'marks',
  levels: {
    easy: { size: 5, chain: 1 },
    medium: { size: 7, chain: 4 },
    hard: { size: 9, chain: Infinity },
  },
  rules: [
    'Place one star in every row, every column and every outlined region.',
    'Stars never touch each other, not even at a corner.',
  ],
  made: 'Stars are placed legally first, and a region is grown around each one. Where the regions leave more than one answer, squares along the borders are handed from one region to the next until a single answer is left.',
  generate(rng, { size, chain }) {
    const grid = createGrid(size);
    const start = allUnsure(grid.cells);
    const base: Rule<Cell>[] = [
      ...grid.rows.map((line, i) => exactly(1, line, `row ${i + 1} has exactly one star`)),
      ...grid.columns.map((line, i) => exactly(1, line, `column ${i + 1} has exactly one star`)),
      ...grid.cells.flatMap((a) =>
        at(grid.around, a)
          .filter((b) => b > a)
          .map((b) => notBoth(a, b, 'stars cannot touch')),
      ),
    ];
    const solverFor = (owner: Table<Cell, Star>): Solver<Cell> =>
      createSolver(grid.cells, [
        ...base,
        ...createAddresses<Star>(size).map((star) => {
          const region = grid.cells.filter((cell) => at(owner, cell) === star);
          return exactly(1, region, `the region around ${grid.name(at(region, 0))} has exactly one star`);
        }),
      ]);
    return retry(() => {
      const built = createSolver(grid.cells, base).build(start, rng);
      if (!built) return null;
      const isStar = (cell: Cell): boolean => bitsAt(built, cell) === YES;
      const settled = repair(growRegions(grid, rng, grid.cells.filter(isStar)), {
        tries: 120,
        prove: (owner) => solverFor(owner).solve(start, { chain }),
        change(owner, verdict) {
          if (verdict.status === 'impossible') return null;
          const open = verdict.unclear.filter((cell) => !isStar(cell));
          if (open.length === 0) return null;
          const cell = rng.pick(open);
          const from = at(owner, cell);
          const neighbors = at(grid.sides, cell)
            .map((other) => at(owner, other))
            .filter((star) => star !== from);
          if (neighbors.length === 0) return null;
          const to = rng.pick(neighbors);
          const changed = grid.cells.map((other) => (other === cell ? to : at(owner, other)));
          // Handing the square over must not split the region it came from.
          return groupsOf(grid, (other) => at(changed, other) === from).length === 1 ? changed : null;
        },
      });
      if (!settled) return null;
      const { candidate: owner, proof } = settled;
      return deduced(proof, {
        view: { width: size, height: size, mark: 'star', regions: owner, tint: true },
        answer: proof.answer.map(toMark),
        steps: explain(proof, (cell, value) =>
          value === YES ? `Place a star at ${grid.name(cell)}` : `No star at ${grid.name(cell)}`,
        ),
      });
    });
  },
});
