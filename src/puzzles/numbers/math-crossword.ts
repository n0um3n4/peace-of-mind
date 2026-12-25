import { type Address, type Cell, at, range } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { retry } from '../../core/random.ts';
import { listsWhere } from '../../core/sums.ts';
import { reveal } from '../../logic/craft.ts';
import { explain } from '../../logic/proof.ts';
import { eachOnce, matchesOne } from '../../logic/rules.ts';
import { createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { ANY_DIGIT, printed, startWith } from './shared.ts';

/** One of the nine digits. They sit on a board that also has squares for the signs and the results. */
type Digit = Address<'digit'>;
type Sign = '+' | '−' | '×' | '÷';
type Signs = readonly [Sign, Sign];
/** Kept as a fraction, so that 7 ÷ 3 × 9 is exactly 21. */
type Fraction = readonly [top: number, bottom: number];
const APPLY: Readonly<Record<Sign, (a: Fraction, b: number) => Fraction>> = {
  '+': ([top, bottom], b) => [top + b * bottom, bottom],
  '−': ([top, bottom], b) => [top - b * bottom, bottom],
  '×': ([top, bottom], b) => [top * b, bottom],
  '÷': ([top, bottom], b) => [top, bottom * b],
};
/** Work from left to right, as the rules say. Hands back what you get halfway, and at the end. */
function evaluate(numbers: readonly number[], [first, second]: Signs): readonly [Fraction, Fraction] {
  const middle = APPLY[first]([at(numbers, 0), 1], at(numbers, 1));
  return [middle, APPLY[second](middle, at(numbers, 2))];
}
/** We only print equations without fractions and negative numbers. */
const isPlain = ([top, bottom]: Fraction): boolean => top >= 0 && top % bottom === 0;

export default definePuzzle({
  board: 'numbers',
  levels: {
    easy: { signs: ['+', '−'], shown: 3, chain: 0 },
    medium: { signs: ['+', '−', '×'], shown: 2, chain: 2 },
    hard: { signs: ['+', '−', '×', '÷'], shown: 0, chain: Infinity },
  },
  rules: [
    'Place the digits 1 to 9 in the empty squares, using each one once.',
    'All six equations must be right: three across and three down.',
    'Work strictly from left to right, or top to bottom. For example, 2 + 3 × 4 is 20 here, not 14.',
  ],
  made: 'The nine digits are dealt at random and signs are chosen that give whole results. The program then checks whether the six results force every digit, and prints one more digit wherever they do not.',
  generate(rng, { signs, shown, chain }: { signs: readonly Sign[]; shown: number; chain: number }) {
    const digits = createGrid<Digit>(3);
    const board = createGrid(7);
    // Digits on the even squares, signs between them, results along the right and the bottom.
    const spotOf = (digit: Digit): Cell => board.cellAt(digits.xOf(digit) * 2, digits.yOf(digit) * 2);
    const lines = [
      ...digits.rows.map((line, i) => ({
        line,
        name: `row ${i + 1}`,
        square: (x: number) => board.cellAt(x, i * 2),
      })),
      ...digits.columns.map((line, i) => ({
        line,
        name: `column ${i + 1}`,
        square: (y: number) => board.cellAt(i * 2, y),
      })),
    ];

    const answer = rng.shuffle(range(9)).map((n) => n + 1);
    const equations = lines.map((line) =>
      retry(() => {
        const chosen: Signs = [rng.pick(signs), rng.pick(signs)];
        const [middle, end] = evaluate(
          line.line.map((digit) => at(answer, digit)),
          chosen,
        );
        return isPlain(middle) && isPlain(end) ? { ...line, signs: chosen, total: end[0] / end[1] } : null;
      }),
    );
    const solver = createSolver(digits.cells, [
      eachOnce(digits.cells, 'the grid'),
      ...equations.map(({ line, name, signs: used, total }) => {
        // The player may well try digits that go below zero halfway, such as 2 − 4 + 9. The rules do not forbid it, so
        // the solver has to count that as a solution too.
        const works = (list: readonly number[]): boolean => {
          const [, [top, bottom]] = evaluate(list, used);
          return new Set(list).size === 3 && top === total * bottom;
        };
        return matchesOne(line, listsWhere(3, 9, works), `${name} must come to ${total}`);
      }),
    ]);
    const { clues, proof } = reveal(rng.sample(digits.cells, shown), rng, (given) =>
      solver.solve(startWith(answer, digits.cells, given, ANY_DIGIT), { chain }),
    );

    const digitAt = new Map(digits.cells.map((digit) => [spotOf(digit), digit]));
    const onBoard = <V>(values: readonly V[]): (V | null)[] =>
      board.cells.map((cell) => {
        const digit = digitAt.get(cell);
        return digit === undefined ? null : at(values, digit);
      });
    const labels = new Map(
      equations.flatMap(({ square, signs: [first, second], total }) => [
        [square(1), first],
        [square(3), second],
        [square(5), '='],
        [square(6), String(total)],
      ]),
    );
    const say = (digit: Digit, value: number): string =>
      `Row ${digits.yOf(digit) + 1}, column ${digits.xOf(digit) + 1} is ${value}`;
    return deduced(proof, {
      view: {
        width: 7,
        height: 7,
        max: 9,
        labels: Object.fromEntries(labels),
        hidden: board.cells.filter((cell) => !digitAt.has(cell) && !labels.has(cell)),
        given: onBoard(printed(answer, digits.cells, clues)),
      },
      answer: onBoard(proof.answer),
      steps: explain(proof, say).map((step) => ({ ...step, at: spotOf(step.at) })),
    });
  },
});
