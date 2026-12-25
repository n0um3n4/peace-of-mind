import { type Cell, type Table, at, range } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import type { Rng } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { solveMagic } from '../../logic/magic-solver.ts';
import { explain } from '../../logic/proof.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

/** Every 3x3 magic square has this form: a middle number and two spacings. */
function smallSquare(rng: Rng): Table<Cell, number> {
  const a = rng.between(1, 4);
  // A second spacing of 2a would repeat numbers.
  const b = rng.pick(
    range(9)
      .map((i) => a + 1 + i)
      .filter((n) => n !== 2 * a),
  );
  const c = a + b + rng.between(1, 9);
  // prettier-ignore
  const square = [
    c - b,     c + a + b, c - a,
    c + b - a, c,         c - b + a,
    c + a,     c - a - b, c + b,
  ];
  return rng.chance(0.5) ? square : square.map((_, i) => at(square, (i % 3) * 3 + Math.floor(i / 3)));
}

/**
 * For 4x4, combine two number patterns in which every line (diagonals too) holds 0, 1, 2 and 3 once, and no pairing
 * repeats. Shuffling which number each symbol stands for keeps every line's total the same.
 */
function largeSquare(rng: Rng): Table<Cell, number> {
  const first = [0, 1, 2, 3, 2, 3, 0, 1, 3, 2, 1, 0, 1, 0, 3, 2];
  const second = [0, 1, 2, 3, 3, 2, 1, 0, 1, 0, 3, 2, 2, 3, 0, 1];
  const [fours, ones] = [rng.shuffle(range(4)), rng.shuffle(range(4))];
  const lowest = rng.between(0, 12) + 1;
  return first.map((symbol, i) => 4 * at(fours, symbol) + at(ones, at(second, i)) + lowest);
}

export default definePuzzle({
  board: 'numbers',
  levels: { easy: { size: 3, least: 5 }, medium: { size: 3, least: 0 }, hard: { size: 4, least: 0 } },
  rules: [
    'Fill the empty squares so that every row, every column and both long diagonals add up to the same total.',
    'All the numbers are different.',
  ],
  made: 'A complete magic square is built from a formula with random spacings. Numbers are removed while the gaps can still be filled one at a time, each from a line where only one number is missing.',
  generate(rng, { size, least }) {
    const grid = createGrid(size);
    const square = size === 3 ? smallSquare(rng) : largeSquare(rng);
    const showing = (shown: ReadonlySet<Cell>): Table<Cell, number | null> =>
      grid.cells.map((cell) => (shown.has(cell) ? at(square, cell) : null));
    const proven = strip(grid.cells, rng, (left) => solveMagic(grid, showing(left)), least);
    if (!proven) throw new Error('A full square is always solved');
    const { clues, proof } = proven;
    return deduced(proof, {
      view: {
        width: size,
        height: size,
        max: Math.max(...proof.answer),
        given: showing(clues).map((value) => (value === null ? null : String(value))),
      },
      answer: proof.answer,
      steps: explain(proof, (cell, value) => `${grid.name(cell)} is ${value}`),
    });
  },
});
