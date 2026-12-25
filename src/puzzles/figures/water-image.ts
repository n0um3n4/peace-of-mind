import { retry } from '../../core/random.ts';
import { definePuzzle } from '../recipe.ts';
import { reflectedText } from './reflection.ts';

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { length: 4, changing: 2, subtle: false },
    medium: { length: 5, changing: 3, subtle: true },
    hard: { length: 6, changing: 4, subtle: true },
  },
  rules: [
    'Choose the image you would see in still water just below the text.',
    'The order of the letters stays the same. Only top and bottom change places.',
  ],
  made: 'The letters are drawn from straight strokes and reflected point by point. Letters such as E and H look the same in water, and the program checks for that, so no wrong option can accidentally be right.',
  generate: (rng, settings) => retry(() => reflectedText(rng, 'water', settings)),
});
