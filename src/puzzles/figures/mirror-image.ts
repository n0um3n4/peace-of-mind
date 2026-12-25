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
    'Choose the image you would see in a mirror standing to the right of the text.',
    'Start at the letter nearest to the mirror: it comes first in the reflection. Then check that each letter is flipped.',
  ],
  made: 'The letters are drawn from straight strokes and the reflection is calculated point by point. That is also how the program knows that A, H and M look the same in a mirror, so a “mistake” in one of those never appears as a wrong option.',
  generate: (rng, settings) => retry(() => reflectedText(rng, 'mirror', settings)),
});
