import type { Level } from '../../core/level.ts';
import { retry } from '../../core/random.ts';
import { inkOf } from '../../drawing/figure.ts';
import { pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { IDEAS, collect, onlyStandsOut } from './ideas.ts';

export default definePuzzle({
  board: 'choice',
  levels: { easy: { from: 'easy' }, medium: { from: 'medium' }, hard: { from: 'hard' } },
  rules: [
    'Four of the five figures have something in common. Choose the one that does not fit.',
    'If nothing simple works, compare two properties with each other, such as the number of dots and the number of sides.',
  ],
  made: 'Four figures follow one idea and the fifth breaks it. The program then looks at everything else a careful person might notice, 13 properties in all, and throws the question away if any other figure stands out by itself.',
  generate(rng, { from }: { from: Level }) {
    return retry(() => {
      const idea = rng.pick(IDEAS[from])(rng);
      const family = collect(rng, idea.pool, 4, idea.fits);
      const [odd] = collect(rng, idea.pool, 1, (figure) => !idea.fits(figure)) ?? [];
      if (!family || !odd || !onlyStandsOut([...family, odd], odd)) return null;
      return question(rng, {
        prompt: 'Which figure does not belong with the others?',
        layout: 'figures',
        count: 5,
        right: pictureOption(inkOf(odd)),
        wrong: family.map((figure) => ({
          ...pictureOption(inkOf(figure)),
          why: `This one fits with the others: ${idea.say(figure)}.`,
        })),
        explain: [
          `What the other four have in common: ${idea.text}`,
          `This one does not fit: ${idea.say(odd)}.`,
        ],
      });
    });
  },
});
