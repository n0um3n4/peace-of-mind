import { at, range } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { anagramsOf } from '../../data/dictionary.ts';
import { THEMES } from '../../data/themes.ts';
import { exactlyOne } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

export default definePuzzle({
  board: 'spelling',
  levels: { easy: { from: 4, to: 5 }, medium: { from: 6, to: 7 }, hard: { from: 8, to: 9 } },
  rules: ['Rearrange the letters to make a word that fits the theme. Use every letter once.'],
  made: 'A themed word is shuffled. Before you see it, the dictionary is searched for any other word made of exactly the same letters. If there is one, a different word is used.',
  generate(rng, { from, to }) {
    return retry(() => {
      const theme = rng.pick(THEMES);
      const words = theme.words.filter(
        (word) => word.length >= from && word.length <= to && anagramsOf(word).length === 1,
      );
      if (words.length === 0) return null;
      const word = rng.pick(words);
      const mixed = rng.shuffle(word).join('');
      // Leaving three letters in their original order gives too much away.
      if (range(word.length - 2).some((i) => mixed.includes(word.slice(i, i + 3)))) return null;
      return exactlyOne([anagramsOf(mixed)], (answers) => ({
        view: { look: 'tiles', letters: [...mixed.toUpperCase()], note: `Theme: ${theme.name}` },
        answer: at(answers, 0).toUpperCase(),
      }));
    });
  },
});
