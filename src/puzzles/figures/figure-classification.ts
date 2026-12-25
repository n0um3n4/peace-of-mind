import type { Level } from '../../core/level.ts';
import { retry } from '../../core/random.ts';
import { draw, frames, inkOf } from '../../drawing/figure.ts';
import { pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { IDEAS, collect, sharesEverything } from './ideas.ts';

export default definePuzzle({
  board: 'choice',
  levels: { easy: { from: 'easy' }, medium: { from: 'medium' }, hard: { from: 'hard' } },
  rules: [
    'The three figures at the top belong together for one reason. Choose the option that belongs with them.',
    'Something only two of them share is not the reason. It has to be true of all three.',
  ],
  made: 'The program picks one idea, draws figures that follow it and figures that break it, and then checks that anything else the three examples happen to share is also true of the right answer. That way no accidental pattern can lead you astray.',
  generate(rng, { from }: { from: Level }) {
    return retry(() => {
      const idea = rng.pick(IDEAS[from])(rng);
      const family = collect(rng, idea.pool, 4, idea.fits);
      const strangers = collect(rng, idea.pool, 3, (figure) => !idea.fits(figure));
      if (!family || !strangers) return null;
      const [right, ...examples] = family;
      if (!right || !sharesEverything(examples, right)) return null;
      return question(rng, {
        prompt: 'Which figure belongs with these three?',
        layout: 'figures',
        stage: frames(examples.map(draw)),
        right: pictureOption(inkOf(right)),
        wrong: strangers.map((figure) => ({
          ...pictureOption(inkOf(figure)),
          why: `This one does not belong: ${idea.say(figure)}.`,
        })),
        explain: [`What the three have in common: ${idea.text}`, `The answer fits: ${idea.say(right)}.`],
      });
    });
  },
});
