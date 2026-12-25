import { type Cell, type Table, at, range } from '../../core/address.ts';
import { createGrid, touchingPairs } from '../../core/grid.ts';
import { randomLatin } from '../../core/latin.ts';
import { retry } from '../../core/random.ts';
import { repair } from '../../logic/craft.ts';
import { NO, YES, bitsAt } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { allJoined, countRule, notBoth } from '../../logic/rules.ts';
import { type Rule, type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure, shadeOrClear, toMark } from './shared.ts';

export default definePuzzle({
  board: 'marks',
  levels: {
    easy: { size: 5, chain: 3 },
    medium: { size: 6, chain: 6 },
    hard: { size: 8, chain: Infinity },
  },
  rules: [
    'Shade squares so that no number appears twice among the clear squares of any row or column.',
    'Shaded squares never share a side.',
    'All the clear squares stay joined together.',
  ],
  made: 'A legal shading comes first. Clear squares get numbers that never repeat in a line, and each shaded square gets a number that clashes with something it can see. Shaded numbers are then re-drawn until only one shading works.',
  generate(rng, { size, chain }) {
    const grid = createGrid(size);
    const start = allUnsure(grid.cells);
    const base: Rule<Cell>[] = [
      ...touchingPairs(grid).map(([a, b]) => notBoth(a, b, 'shaded squares cannot share a side')),
      allJoined(grid.sides, grid.cells, NO, 'the clear squares would be cut apart'),
    ];
    const builder = createSolver(grid.cells, base);
    const lines = [
      ...grid.rows.map((cells, i) => ({ cells, name: `row ${i + 1}` })),
      ...grid.columns.map((cells, i) => ({ cells, name: `column ${i + 1}` })),
    ];
    const solverFor = (numbers: Table<Cell, number>): Solver<Cell> =>
      createSolver(grid.cells, [
        ...base,
        ...lines.flatMap(({ cells, name }) =>
          range(size)
            .map((n) => ({ number: n + 1, same: cells.filter((cell) => at(numbers, cell) === n + 1) }))
            .filter(({ same }) => same.length > 1)
            .map(({ number, same }) =>
              countRule(same, { min: same.length - 1 }, `only one ${number} may stay clear in ${name}`),
            ),
        ),
      ]);
    return retry(() => {
      const shading = builder.build(start, rng, { prefer: () => YES });
      if (!shading) return null;
      const isShaded = (cell: Cell): boolean => bitsAt(shading, cell) === YES;
      const latin = randomLatin(size, rng);
      /** The number of some clear square that this one can see. */
      const clash = (cell: Cell): number => {
        const inSight = [...at(grid.rows, grid.yOf(cell)), ...at(grid.columns, grid.xOf(cell))];
        return at(latin, rng.pick(inSight.filter((other) => !isShaded(other))));
      };
      const first = grid.cells.map((cell) => (isShaded(cell) ? clash(cell) : at(latin, cell)));
      const settled = repair(first, {
        tries: 30,
        prove: (numbers) => solverFor(numbers).solve(start, { chain }),
        change(numbers, verdict) {
          if (verdict.status === 'impossible') return null;
          const unclear = new Set(verdict.unclear);
          return grid.cells.map((cell) =>
            isShaded(cell) && (unclear.has(cell) || rng.chance(0.15)) ? clash(cell) : at(numbers, cell),
          );
        },
      });
      if (!settled) return null;
      const { candidate: numbers, proof } = settled;
      return deduced(proof, {
        view: { width: size, height: size, mark: 'shade', printed: numbers.map(String) },
        answer: proof.answer.map(toMark),
        steps: explain(proof, shadeOrClear(grid)),
      });
    });
  },
});
