import { type Cell, type Table, at, range } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { type Bits, UNSURE, YES, bitsAt, isSingle } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { countRule, exactly } from '../../logic/rules.ts';
import { type BoardRule, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure, toMark } from './shared.ts';

/** No two full rows (or columns) may be identical. */
const allDifferentLines = (lines: readonly (readonly Cell[])[], kind: string): BoardRule<Cell> => ({
  whole: true,
  text: `two ${kind} would be identical`,
  broken(options) {
    const full = lines
      .map((line) => line.map((cell) => bitsAt(options, cell)))
      .filter((line) => line.every(isSingle))
      .map((line) => line.join(''));
    return new Set(full).size < full.length;
  },
});

export default definePuzzle({
  board: 'marks',
  levels: {
    easy: { size: 6, chain: 0, keep: 0.4 },
    medium: { size: 8, chain: 1, keep: 0.3 },
    hard: { size: 10, chain: 6, keep: 0 },
  },
  rules: [
    'Fill every square with 0 or 1.',
    'Never put three of the same digit next to each other in a line.',
    'Every row and column has as many 0s as 1s.',
    'No two rows are the same, and no two columns are the same.',
  ],
  made: 'A complete legal grid is filled at random first. Digits are then removed one by one, and each removal is kept only if the grid can still be finished without guessing.',
  generate(rng, { size, chain, keep }) {
    const grid = createGrid(size);
    const half = size / 2;
    const lines = [
      ...grid.rows.map((cells, i) => ({ cells, name: `row ${i + 1}` })),
      ...grid.columns.map((cells, i) => ({ cells, name: `column ${i + 1}` })),
    ];
    const solver = createSolver(grid.cells, [
      ...lines.map(({ cells, name }) => exactly(half, cells, `${name} needs ${half} zeros and ${half} ones`)),
      ...lines.flatMap(({ cells, name }) =>
        range(size - 2).map((i) =>
          countRule(cells.slice(i, i + 3), { min: 1, max: 2 }, `${name} cannot have three in a row the same`),
        ),
      ),
      allDifferentLines(grid.rows, 'rows'),
      allDifferentLines(grid.columns, 'columns'),
    ]);
    const filled = retry(() => solver.build(allUnsure(grid.cells), rng));
    const startFor = (shown: ReadonlySet<Cell>): Table<Cell, Bits> =>
      grid.cells.map((cell) => (shown.has(cell) ? bitsAt(filled, cell) : UNSURE));
    const proven = strip(
      grid.cells,
      rng,
      (left) => solver.solve(startFor(left), { chain }),
      Math.ceil(grid.size * keep),
    );
    if (!proven) throw new Error('A full grid is always solved');
    const { clues: shown, proof } = proven;
    const digit = (value: number): string => (value === YES ? '1' : '0');
    return deduced(proof, {
      view: {
        width: size,
        height: size,
        mark: 'binary',
        given: grid.cells.map((cell) => (shown.has(cell) ? digit(at(proof.answer, cell)) : null)),
      },
      answer: proof.answer.map(toMark),
      steps: explain(proof, (cell, value) => `${grid.name(cell)} is ${digit(value)}`),
    });
  },
});
