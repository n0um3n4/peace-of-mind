import { retry } from '../../core/random.ts';
import { definePuzzle } from '../recipe.ts';
import { makeMatrix } from './matrix.ts';

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { size: 2, across: 1, down: 0 },
    medium: { size: 2, across: 1, down: 1 },
    hard: { size: 2, across: 2, down: 1 },
  },
  rules: [
    'Three figures of a 2×2 pattern are shown. Choose the one that completes it.',
    'What changes from left to right in the top row changes the same way in the bottom row. The same goes for the columns.',
  ],
  made: 'This is a figure matrix cut down to 2×2. With only one example of each change to go on, every property you can see matters.',
  generate: (rng, settings) => retry(() => makeMatrix(rng, settings)),
});
