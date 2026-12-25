import { type Cell, at } from '../../core/address.ts';
import { createGrid, randomRegions } from '../../core/grid.ts';
import { retry } from '../../core/random.ts';
import { sumLists } from '../../core/sums.ts';
import { reveal, strip } from '../../logic/craft.ts';
import { valueOf } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { eachOnce, matchesOne } from '../../logic/rules.ts';
import { type LocalRule, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { ANY_DIGIT, type House, printed, sayNumber, startWith, sudokuHouses } from './shared.ts';

type Cage = readonly Cell[];

/**
 * The classic killer trick: a row, column or box always totals 45. Take away the cages that lie fully inside
 * it, and the squares left over must make up the difference.
 */
function ruleOf45(
  houses: readonly House[],
  cages: readonly Cage[],
  totalOf: (cage: Cage) => number,
): LocalRule<Cell>[] {
  return houses.flatMap(({ cells, name }) => {
    const inside = cages.filter((cage) => cage.every((cell) => cells.includes(cell)));
    const covered = new Set(inside.flat());
    const rest = cells.filter((cell) => !covered.has(cell));
    if (inside.length === 0 || rest.length === 0 || rest.length > 4) return [];
    const total = 45 - inside.reduce((sum, cage) => sum + totalOf(cage), 0);
    const text = `${name} totals 45, so its squares outside the full cages make ${total}`;
    return [matchesOne(rest, sumLists(rest.length, total), text)];
  });
}

export default definePuzzle({
  board: 'numbers',
  levels: {
    easy: { largest: 3, chain: 0, spare: 12 },
    medium: { largest: 4, chain: 0, spare: 4 },
    hard: { largest: 4, chain: 2, spare: 0 },
  },
  rules: [
    'Fill the grid so that every row, column and 3×3 box contains 1 to 9 once each.',
    'The numbers in each dashed cage add up to its small total.',
    'A number never repeats inside a cage.',
  ],
  made: 'A finished sudoku is cut into random cages and each cage gets its total. If the totals alone do not settle every square, single numbers are revealed until they do, and any reveal that turns out to be unnecessary is taken back.',
  generate(rng, { largest, chain, spare }) {
    const grid = createGrid(9);
    const { houses, boxOf } = sudokuHouses(grid);
    const sudoku = houses.map(({ cells, name }) => eachOnce(cells, name));
    const blank = grid.cells.map(() => ANY_DIGIT);
    const filled = retry(() => createSolver(grid.cells, sudoku).build(blank, rng, { budget: 400 }));
    const answer = Array.from(filled, valueOf);
    const cages = retry(() => {
      const groups = randomRegions(grid, rng, { min: 2, max: largest, scraps: 'merge' });
      const noRepeats = groups?.every(
        (cage) => new Set(cage.map((cell) => at(answer, cell))).size === cage.length,
      );
      return noRepeats ? groups : null;
    });
    const totalOf = (cage: Cage): number => cage.reduce((sum, cell) => sum + at(answer, cell), 0);
    const solver = createSolver(grid.cells, [
      ...sudoku,
      ...cages.map((cage) =>
        matchesOne(
          cage,
          sumLists(cage.length, totalOf(cage)),
          `the cage at ${grid.name(at(cage, 0))} adds up to ${totalOf(cage)}`,
        ),
      ),
      ...ruleOf45(houses, cages, totalOf),
    ]);
    const prove = (shown: ReadonlySet<Cell>) =>
      solver.solve(startWith(answer, grid.cells, shown, ANY_DIGIT), { chain });
    const enough = reveal(rng.sample(grid.cells, spare), rng, prove);
    const { clues, proof } = strip(enough.clues, rng, prove, spare) ?? enough;
    return deduced(proof, {
      view: {
        width: 9,
        height: 9,
        max: 9,
        regions: boxOf,
        cages,
        tags: Object.fromEntries(cages.map((cage) => [at(cage, 0), String(totalOf(cage))])),
        given: printed(answer, grid.cells, clues),
      },
      answer: proof.answer,
      steps: explain(proof, sayNumber(grid)),
    });
  },
});
