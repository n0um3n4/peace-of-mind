import { type Cell, type Table, at } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { type Bits, NO, UNSURE, YES } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { exactly } from '../../logic/rules.ts';
import { type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { toMark } from './shared.ts';

export default definePuzzle({
  board: 'marks',
  levels: {
    easy: { size: 6, mines: 0.18, chain: 0, keep: 0.6 },
    medium: { size: 8, mines: 0.2, chain: 1, keep: 0.45 },
    hard: { size: 10, mines: 0.22, chain: 5, keep: 0 },
  },
  rules: [
    'Find every mine hidden under the covered squares.',
    'A number says how many of the up to eight squares around it are mines.',
    'A covered square may be safe. Nothing explodes here, so take your time.',
  ],
  made: 'Mines are scattered at random and every safe square gets its number. Numbers are then covered up again one by one, as long as the mines can still be found by logic. Ordinary minesweeper skips that step, which is why it sometimes forces a guess.',
  generate(rng, { size, mines, chain, keep }) {
    const grid = createGrid(size);
    return retry(() => {
      const mined = new Set(rng.sample(grid.cells, Math.round(grid.size * mines)));
      const safe = grid.cells.filter((cell) => !mined.has(cell));
      const touching = (cell: Cell): number =>
        at(grid.around, cell).filter((other) => mined.has(other)).length;
      const solverFor = (shown: ReadonlySet<Cell>): Solver<Cell> =>
        createSolver(
          grid.cells,
          Array.from(shown, (cell) => {
            const count = touching(cell);
            const text = `the ${count} at ${grid.name(cell)} touches exactly ${count} ${count === 1 ? 'mine' : 'mines'}`;
            return exactly(count, at(grid.around, cell), text);
          }),
        );
      const startFor = (shown: ReadonlySet<Cell>): Table<Cell, Bits> =>
        grid.cells.map((cell) => (shown.has(cell) ? NO : UNSURE));
      // Null if some mine cannot be proven even with every number in sight: it is walled in by other mines.
      const proven = strip(
        safe,
        rng,
        (shown) => solverFor(shown).solve(startFor(shown), { chain }),
        Math.ceil(grid.size * keep),
      );
      if (!proven) return null;
      const { clues: shown, proof } = proven;
      return deduced(proof, {
        view: {
          width: size,
          height: size,
          mark: 'mine',
          covered: true,
          given: grid.cells.map((cell) => (shown.has(cell) ? String(touching(cell)) : null)),
        },
        answer: grid.cells.map((cell) => (shown.has(cell) ? null : toMark(at(proof.answer, cell)))),
        steps: explain(proof, (cell, value) =>
          value === YES ? `${grid.name(cell)} is a mine` : `${grid.name(cell)} is safe`,
        ),
      });
    });
  },
});
