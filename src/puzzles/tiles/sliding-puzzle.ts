import { definePuzzle } from '../recipe.ts';
import { scramble } from './shared.ts';

export default definePuzzle({
  board: 'slide',
  levels: {
    easy: { size: 3, moves: 40, least: 10 },
    medium: { size: 4, moves: 90 },
    hard: { size: 5, moves: 180 },
  },
  rules: [
    'Put the tiles in order, with the gap in the bottom right corner.',
    'Choose a tile in line with the gap to slide it, along with any tiles in between.',
  ],
  made: 'The board starts solved and is shuffled with random legal moves. Dealing the tiles out at random would not do: exactly half of all arrangements are impossible to solve. On 3×3 boards the shortest solution is found by search.',
  generate: (rng, settings) => scramble(rng, settings),
});
