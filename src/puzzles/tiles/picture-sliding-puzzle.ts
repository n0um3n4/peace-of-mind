import { drawPicture } from '../../drawing/pictures.ts';
import { definePuzzle } from '../recipe.ts';
import { scramble } from './shared.ts';

export default definePuzzle({
  board: 'slide',
  levels: {
    easy: { size: 3, moves: 40, least: 8, numbers: true },
    medium: { size: 4, moves: 80, numbers: true },
    hard: { size: 4, moves: 120, numbers: false },
  },
  rules: [
    'Slide the pieces until the picture is whole, with the gap in the bottom right corner.',
    'Choose a piece in line with the gap to slide it, along with any pieces in between.',
  ],
  made: 'The picture is drawn by code from the same seed as the puzzle: a scene is chosen, then its colors, shapes and details are varied. The pieces are shuffled with random legal moves, so every board can be solved.',
  generate(rng, { numbers, ...settings }) {
    const picture = drawPicture(rng);
    return scramble(rng, settings, { picture, numbers });
  },
});
