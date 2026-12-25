import { type Cell, at } from '../../core/address.ts';
import { type Grid, createGrid, groupsOf } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { sumLists } from '../../core/sums.ts';
import { repair } from '../../logic/craft.ts';
import { type Options, valueOf } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { matchesOne, noRepeat } from '../../logic/rules.ts';
import { type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { ANY_DIGIT, sayNumber } from './shared.ts';

const LONGEST_RUN = 5;

/** Neighboring white squares that share one sum. */
interface Run {
  readonly direction: 'across' | 'down';
  readonly cells: readonly Cell[];
  /** The block where the sum is printed. */
  readonly clueAt: Cell;
}

function findRuns(grid: Grid, isBlock: (cell: Cell) => boolean): Run[] {
  const runsIn = (line: readonly Cell[], direction: Run['direction']): Run[] => {
    const runs: { direction: Run['direction']; clueAt: Cell; cells: Cell[] }[] = [];
    for (const cell of line) {
      if (isBlock(cell)) runs.push({ direction, clueAt: cell, cells: [] });
      else runs.at(-1)?.cells.push(cell);
    }
    return runs.filter((run) => run.cells.length > 0);
  };
  return [
    ...grid.rows.flatMap((line) => runsIn(line, 'across')),
    ...grid.columns.flatMap((line) => runsIn(line, 'down')),
  ];
}

interface Layout {
  readonly runs: readonly Run[];
  readonly isBlock: (cell: Cell) => boolean;
}

/**
 * Blocks placed symmetrically so that every run is 2..5 squares long.
 * Scattering blocks at random almost never manages that, so we repair instead: fill in lone squares and break
 * up long runs until nothing is wrong. Blocks are only ever added, so this always ends.
 */
function randomLayout(grid: Grid, rng: Rng): Layout | null {
  const inner = grid.width - 1;
  // The first row and column are always blocks: that is where the sums of the outer runs are printed.
  const blocks = new Set(grid.cells.filter((cell) => grid.xOf(cell) === 0 || grid.yOf(cell) === 0));
  const isBlock = (cell: Cell): boolean => blocks.has(cell);
  const addBlock = (cell: Cell): void => {
    blocks.add(cell).add(grid.cellAt(inner + 1 - grid.xOf(cell), inner + 1 - grid.yOf(cell)));
  };
  for (let i = 0; i < inner / 2; i++) addBlock(grid.cellAt(rng.between(1, inner), rng.between(1, inner)));
  for (;;) {
    const runs = findRuns(grid, isBlock);
    const wrong = runs.filter(({ cells }) => cells.length === 1 || cells.length > LONGEST_RUN);
    if (wrong.length === 0) {
      const white = grid.size - blocks.size;
      const joined = groupsOf(grid, (cell) => !isBlock(cell)).length === 1;
      return joined && white >= inner * inner * 0.55 ? { runs, isBlock } : null;
    }
    const { cells } = rng.pick(wrong);
    addBlock(at(cells, cells.length === 1 ? 0 : rng.between(2, cells.length - 3)));
  }
}

export default definePuzzle({
  board: 'numbers',
  levels: { easy: { size: 5 }, medium: { size: 7 }, hard: { size: 9 } },
  rules: [
    'Fill the empty squares with digits from 1 to 9.',
    'Each run across or down adds up to the number printed at its start.',
    'A digit never repeats inside a run.',
  ],
  made: 'This one is hard to generate: random sums almost always have many answers. So the program fills the grid, finds the squares that are still unclear, re-rolls only the runs through one of them, and keeps the change if fewer squares are unclear.',
  generate(rng, { size }) {
    const grid = createGrid(size);
    return retry(() => {
      const layout = randomLayout(grid, rng);
      if (!layout) return null;
      const { runs, isBlock } = layout;
      // Blocks are not part of the sums, so they are fixed at a dummy value that no rule looks at.
      const blank = grid.cells.map((cell) => (isBlock(cell) ? 1 : ANY_DIGIT));
      // Very high and very low digits make totals with few combinations, which are easier to pin down.
      const extreme = (): number => 1 << rng.pick([0, 0, 1, 1, 7, 7, 8, 8, 2, 6, 3, 5, 4]);
      const filler = createSolver(
        grid.cells,
        runs.map((run) => noRepeat(run.cells, 'a run cannot repeat a digit')),
      );
      const fillFrom = (from: readonly number[]) => filler.build(from, rng, { prefer: extreme, budget: 600 });
      const totalOf = (run: Run, filled: Options<Cell>): number =>
        run.cells.reduce((sum, cell) => sum + valueOf(at(filled, cell)), 0);
      const solverFor = (filled: Options<Cell>): Solver<Cell> =>
        createSolver(
          grid.cells,
          runs.map((run) => {
            const [length, total] = [run.cells.length, totalOf(run, filled)];
            const text = `the ${total} ${run.direction} at ${grid.name(run.clueAt)} needs ${length} different digits`;
            return matchesOne(run.cells, sumLists(length, total), text);
          }),
        );
      const first = fillFrom(blank);
      if (!first) return null;
      const settled = repair(first, {
        tries: 200,
        prove: (filled) => solverFor(filled).solve(blank, { chain: 0 }),
        change(filled, verdict) {
          if (verdict.status === 'impossible') return null;
          const unclear = rng.pick(verdict.unclear);
          const nearby = runs.filter((run) => run.cells.includes(unclear)).flatMap((run) => run.cells);
          const redo = new Set(nearby.filter(() => rng.chance(0.6)));
          return fillFrom(grid.cells.map((cell) => (redo.has(cell) ? ANY_DIGIT : at(filled, cell))));
        },
      });
      if (!settled) return null;
      const { candidate: filled, proof } = settled;
      const sumAt = (cell: Cell, direction: Run['direction']): { [key in Run['direction']]?: number } => {
        const run = runs.find((other) => other.clueAt === cell && other.direction === direction);
        return run ? { [direction]: totalOf(run, filled) } : {};
      };
      return deduced(proof, {
        view: {
          width: size,
          height: size,
          max: 9,
          runs: Object.fromEntries(
            grid.cells
              .filter(isBlock)
              .map((cell) => [cell, { ...sumAt(cell, 'across'), ...sumAt(cell, 'down') }]),
          ),
        },
        answer: grid.cells.map((cell) => (isBlock(cell) ? null : at(proof.answer, cell))),
        steps: explain(proof, sayNumber(grid)),
      });
    });
  },
});
