import type { NumbersContent } from '../../src/machines/content.ts';
import { must, range, upTo } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { type Domains, type Values, isOnlySolution, solutionsOf } from '../support/search.ts';
import { squaresOf } from '../support/squares.ts';

type View = NumbersContent['view'];

/** The printed number of a square, or everything that could go there. */
const domainsOf = ({ given, max, width, height }: View): Domains =>
  range(width * height).map((i) => {
    const printed = given?.[i] ?? null;
    return printed === null ? upTo(max) : [Number(printed)];
  });
/** Is the number in this square also in one of the others? */
const repeats = (values: Values, square: number, others: readonly number[]): boolean =>
  others.some((other) => other !== square && values[other] === values[square]);

// ---- Sudoku ----

const nine = squaresOf({ width: 9, height: 9 });
const boxOf = (i: number): number[] =>
  nine.list.filter(
    (j) => Math.floor(i / 27) === Math.floor(j / 27) && Math.floor((i % 9) / 3) === Math.floor((j % 9) / 3),
  );
const diagonals = [
  nine.list.filter((i) => i % 10 === 0),
  nine.list.filter((i) => i % 8 === 0 && i > 0 && i < 80),
];
/** Every square with all the squares that must not hold the same digit. */
const sudokuPeers = nine.list.map((i) => [...new Set([...nine.row(i), ...nine.column(i), ...boxOf(i)])]);
const sudokuXPeers = sudokuPeers.map((peers, i) => [
  ...peers,
  ...diagonals.filter((line) => line.includes(i)).flat(),
]);
const sudoku = (peers: readonly (readonly number[])[]) =>
  on('numbers', ({ view, answer }) => {
    const broken = (values: Values, i: number): boolean => repeats(values, i, must(peers[i]));
    isOnlySolution(solutionsOf(domainsOf(view), { broken }), answer);
  });

checkFamily('numbers', {
  sudoku: sudoku(sudokuPeers),
  'sudoku-x': sudoku(sudokuXPeers),
});
