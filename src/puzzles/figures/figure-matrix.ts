import { retry } from '../../core/random.ts';
import { definePuzzle } from '../recipe.ts';
import { makeMatrix } from './matrix.ts';

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { size: 3, across: 1, down: 0 },
    medium: { size: 3, across: 1, down: 1 },
    hard: { size: 3, across: 2, down: 1 },
  },
  rules: [
    'The figures follow rules along the rows, down the columns, or both. Choose the figure that belongs in the empty square.',
    'Work out the row rule from a complete row, then check the columns separately.',
  ],
  made: 'Each rule is assigned to the rows or to the columns and never both, so the two directions can be worked out separately. The wrong options each get one rule wrong and everything else right.',
  generate: (rng, settings) => retry(() => makeMatrix(rng, settings)),
});
