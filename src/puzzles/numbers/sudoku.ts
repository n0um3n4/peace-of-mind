import { definePuzzle } from '../recipe.ts';
import { makeSudoku } from './shared.ts';

export default definePuzzle({
  board: 'numbers',
  levels: {
    easy: { least: 38, chain: 0 },
    medium: { least: 30, chain: 0 },
    hard: { least: 22, chain: 2 },
  },
  rules: ['Fill the grid so that every row, column and 3×3 box contains 1 to 9 once each.'],
  made: 'A full valid grid is filled in at random. Numbers are then removed in opposite pairs, and each removal is undone if the grid could no longer be finished by logic. Easy and medium grids need only "nothing else fits here" and "this is the only place left"; hard grids also need short what-if arguments.',
  generate: (rng, settings) => makeSudoku(rng, settings),
});
