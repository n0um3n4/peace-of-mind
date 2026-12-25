import { type Address, type Cell, at, createAddresses } from '../../core/address.ts';
import { createGrid, touchingPairs } from '../../core/grid.ts';
import { randomLatin } from '../../core/latin.ts';
import { retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { upTo } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { lessThan } from '../../logic/rules.ts';
import { type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { latinRules, printed, sayNumber, startWith } from './shared.ts';

/** A place for a sign, between two neighboring squares. */
type Sign = Address<'sign'>;

export default definePuzzle({
  board: 'numbers',
  levels: {
    easy: { size: 4, chain: 0, numbers: 3, signs: 8 },
    medium: { size: 5, chain: 0, numbers: 2, signs: 8 },
    hard: { size: 6, chain: 3, numbers: 0, signs: 0 },
  },
  rules: [
    'Fill the grid so that every row and column contains each number from 1 up to the grid size once.',
    'A sign between two squares always opens towards the larger number.',
  ],
  made: 'A finished number square is made first, with a sign between every two neighbors. Printed numbers are removed first and signs second, for as long as the rest can still be worked out.',
  generate(rng, { size, chain, numbers, signs }) {
    const grid = createGrid(size);
    return retry(() => {
      const answer = randomLatin(size, rng);
      const pairs = touchingPairs(grid).map(([a, b]) =>
        at(answer, a) < at(answer, b) ? { small: a, large: b } : { small: b, large: a },
      );
      const everySign = createAddresses<Sign>(pairs.length);
      const solverFor = (left: Iterable<Sign>): Solver<Cell> =>
        createSolver(grid.cells, [
          ...latinRules(grid),
          ...Array.from(left, (sign) => {
            const { small, large } = at(pairs, sign);
            return lessThan(small, large, `${grid.name(small)} must be less than ${grid.name(large)}`);
          }),
        ]);
      const startFor = (shown: ReadonlySet<Cell>) => startWith(answer, grid.cells, shown, upTo(size));

      const full = solverFor(everySign);
      const fewNumbers = strip(grid.cells, rng, (shown) => full.solve(startFor(shown), { chain }), numbers);
      if (!fewNumbers) return null;
      const start = startFor(fewNumbers.clues);
      const fewSigns = strip(everySign, rng, (left) => solverFor(left).solve(start, { chain }), signs);
      if (!fewSigns) return null;
      return deduced(fewSigns.proof, {
        view: {
          width: size,
          height: size,
          max: size,
          gaps: true,
          signs: Array.from(fewSigns.clues, (sign) => at(pairs, sign)),
          given: printed(answer, grid.cells, fewNumbers.clues),
        },
        answer: fewSigns.proof.answer,
        steps: explain(fewSigns.proof, sayNumber(grid)),
      });
    });
  },
});
