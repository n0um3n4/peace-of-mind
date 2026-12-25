import { retry } from '../../core/random.ts';
import { CATEGORIES } from '../../data/categories.ts';
import type { Level } from '../../core/level.ts';
import { exactlyOne } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const WORDS_PER_GROUP = 4;

export default definePuzzle({
  board: 'groups',
  levels: {
    easy: { mix: ['easy', 'easy', 'easy', 'easy'] },
    medium: { mix: ['easy', 'medium', 'medium', 'medium'] },
    hard: { mix: ['medium', 'hard', 'hard', 'hard'] },
  },
  rules: [
    'Sort the sixteen words into four groups of four. The words in a group have something in common.',
    'Every word belongs to exactly one group. Choose four and check them.',
  ],
  made: 'Four categories are drawn from a hand-written list and four words from each. This is one of the few types that relies on a list: a program can check that no word fits two groups, but it takes a person or a language model to think the categories up. These were written by Claude.',
  generate(rng, { mix }: { mix: readonly Level[] }) {
    return retry(() => {
      const categories = mix.map((level) =>
        rng.pick(CATEGORIES.filter((category) => category.level === level)),
      );
      if (new Set(categories).size < mix.length) return null;
      const groups = categories.map(({ name, words }) => ({
        name,
        words: rng.sample(words, WORDS_PER_GROUP),
      }));
      const words = rng.shuffle(groups.flatMap((group) => group.words));
      // Where could each word go? To one of the four categories only.
      return exactlyOne(
        words.map((word) => categories.filter((category) => category.words.includes(word))),
        () => ({ view: { words, size: WORDS_PER_GROUP }, answer: groups }),
      );
    });
  },
});
