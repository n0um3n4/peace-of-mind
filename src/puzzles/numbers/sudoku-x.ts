import { range } from '../../core/address.ts';
import { definePuzzle } from '../recipe.ts';
import { makeSudoku } from './shared.ts';

export default definePuzzle({
  board: 'numbers',
  levels: {
    easy: { least: 34, chain: 0 },
    medium: { least: 26, chain: 0 },
    hard: { least: 18, chain: 2 },
  },
  rules: [
    'Fill the grid so that every row, column and 3×3 box contains 1 to 9 once each.',
    'Both long diagonals also contain 1 to 9 once each.',
  ],
  made: 'Built like a sudoku, with the two diagonals added as extra rules. They do so much work that these grids can drop well below the number of clues an ordinary sudoku needs.',
  generate: (rng, settings) =>
    makeSudoku(rng, settings, {
      houses: (grid) => [
        { cells: range(9).map((i) => grid.cellAt(i, i)), name: 'the diagonal from the top left' },
        { cells: range(9).map((i) => grid.cellAt(8 - i, i)), name: 'the diagonal from the top right' },
      ],
      frame: { diagonals: true },
    }),
});
