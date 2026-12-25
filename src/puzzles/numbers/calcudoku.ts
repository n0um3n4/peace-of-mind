import { type Cell, at } from '../../core/address.ts';
import { type Grid, createGrid, ownerOf, randomRegions } from '../../core/grid.ts';
import { randomLatin } from '../../core/latin.ts';
import { type Rng, retry } from '../../core/random.ts';
import { listsWhere } from '../../core/sums.ts';
import { upTo } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { matchesOne } from '../../logic/rules.ts';
import { type LocalRule, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { latinRules, sayNumber } from './shared.ts';

type Sign = '+' | '−' | '×' | '÷' | '';
type Numbers = readonly number[];
/** What a cage makes of its numbers. A cage of one square has no sign: it simply shows its number. */
const OPERATIONS: Readonly<Record<Sign, (list: Numbers) => number>> = {
  '+': (list) => list.reduce((a, b) => a + b),
  '×': (list) => list.reduce((a, b) => a * b),
  '−': (list) => Math.max(...list) - Math.min(...list),
  '÷': (list) => Math.max(...list) / Math.min(...list),
  '': (list) => at(list, 0),
};

interface Cage {
  readonly cells: readonly Cell[];
  readonly sign: Sign;
}

/** Subtraction and division only make sense for two squares, and division only when it comes out whole. */
function pickSign(values: Numbers, rng: Rng): Sign {
  if (values.length === 1) return '';
  if (values.length > 2) return rng.pick(['+', '×']);
  const divides = Number.isInteger(OPERATIONS['÷'](values));
  return rng.pick<Sign>(divides ? ['+', '−', '×', '÷', '÷'] : ['+', '−', '×']);
}

/** Removing a square can leave a cage in pieces; return each connected piece. */
function splitJoined(grid: Grid, cells: readonly Cell[]): Cell[][] {
  const pieces: Cell[][] = [];
  const left = new Set(cells);
  for (const first of left) {
    const piece = [first];
    left.delete(first);
    for (const cell of piece)
      for (const next of at(grid.sides, cell)) if (left.delete(next)) piece.push(next);
    pieces.push(piece.toSorted((a, b) => a - b));
  }
  return pieces;
}

export default definePuzzle({
  board: 'numbers',
  levels: {
    easy: { size: 4, largest: 3, chain: 0 },
    medium: { size: 5, largest: 3, chain: 0 },
    hard: { size: 6, largest: 4, chain: 3 },
  },
  rules: [
    'Fill the grid so that every row and column contains each number from 1 up to the grid size once.',
    'The numbers in each outlined cage make its target with the sign shown, in any order.',
    'A number may repeat inside a cage, as long as it does not repeat in a row or column.',
  ],
  made: 'A finished number square is cut into random cages, each given a sign that works for its numbers. When the targets leave more than one answer, one unclear square is split off into a cage of its own, and that repeats until the answer is forced.',
  generate(rng, { size, largest, chain }) {
    const grid = createGrid(size);
    const answer = randomLatin(size, rng);
    const toCage = (cells: readonly Cell[]): Cage => ({
      cells,
      sign: pickSign(
        cells.map((cell) => at(answer, cell)),
        rng,
      ),
    });
    const inLine = (a: Cell, b: Cell): boolean => grid.xOf(a) === grid.xOf(b) || grid.yOf(a) === grid.yOf(b);
    const targetOf = ({ cells, sign }: Cage): number =>
      OPERATIONS[sign](cells.map((cell) => at(answer, cell)));
    const cageRule = (cage: Cage): LocalRule<Cell> => {
      const { cells, sign } = cage;
      const target = targetOf(cage);
      const mayRepeat = (list: Numbers): boolean =>
        list.every((value, i) =>
          list.every((other, j) => i >= j || value !== other || !inLine(at(cells, i), at(cells, j))),
        );
      const lists = listsWhere(
        cells.length,
        size,
        (list) => OPERATIONS[sign](list) === target && mayRepeat(list),
      );
      return matchesOne(cells, lists, `the cage at ${grid.name(at(cells, 0))} must make ${target}${sign}`);
    };

    let cages = retry(() => randomRegions(grid, rng, { min: 2, max: largest, scraps: 'merge' })).map(toCage);
    const start = grid.cells.map(() => upTo(size));
    for (;;) {
      const verdict = createSolver(grid.cells, [...latinRules(grid), ...cages.map(cageRule)]).solve(start, {
        chain,
      });
      if (verdict.status === 'solved') {
        return deduced(verdict, {
          view: {
            width: size,
            height: size,
            max: size,
            regions: ownerOf(
              grid.cells,
              cages.map((cage) => cage.cells),
            ),
            tags: Object.fromEntries(
              cages.map((cage) => [at(cage.cells, 0), `${targetOf(cage)}${cage.sign}`]),
            ),
          },
          answer: verdict.answer,
          steps: explain(verdict, sayNumber(grid)),
        });
      }
      if (verdict.status === 'impossible') throw new Error('The cages come from a real answer');
      const unclear = rng.pick(verdict.unclear);
      cages = cages.flatMap((cage) => {
        if (!cage.cells.includes(unclear)) return [cage];
        const rest = cage.cells.filter((cell) => cell !== unclear);
        return [[unclear], ...splitJoined(grid, rest)].map(toCage);
      });
    }
  },
});
