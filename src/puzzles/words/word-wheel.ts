import { at } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { anagramsOf } from '../../data/dictionary.ts';
import { WHEEL_WORDS } from '../../data/themes.ts';
import { exactlyOne } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const FAIR_WORDS = WHEEL_WORDS.filter((word) => anagramsOf(word).length === 1);

export default definePuzzle({
  board: 'spelling',
  levels: { easy: { shown: 3 }, medium: { shown: 1 }, hard: { shown: 0 } },
  rules: [
    'All nine letters make one nine-letter word. Find it.',
    'The center letter is just the hub of the wheel. It can go anywhere in the word.',
  ],
  made: 'Each word was checked against the dictionary to be the only nine-letter word its letters can make. The letters are then dealt around the wheel at random.',
  generate(rng, { shown }) {
    return retry(() => {
      const word = rng.pick(FAIR_WORDS);
      const mixed = rng.shuffle(word).join('');
      if (mixed.includes(word.slice(0, 3))) return null;
      const start = word.slice(0, shown).toUpperCase();
      return exactlyOne([anagramsOf(mixed)], (answers) => ({
        view: {
          look: 'wheel',
          letters: [...mixed.toUpperCase()],
          note: start === '' ? '' : `The word starts with ${start}.`,
        },
        answer: at(answers, 0).toUpperCase(),
      }));
    });
  },
});
