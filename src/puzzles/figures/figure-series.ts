import { lastOf, range } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { draw, frames, inkOf } from '../../drawing/figure.ts';
import { pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allVisible, baseFigure, figureAt, pickRules, wrongFigures } from './changes.ts';

const STEPS = 5;

export default definePuzzle({
  board: 'choice',
  levels: { easy: { count: 1 }, medium: { count: 2 }, hard: { count: 3 } },
  rules: [
    'Work out what changes from one figure to the next, then choose the figure that comes fifth.',
    'Follow one property at a time: outline, shading, direction, size, dots.',
  ],
  made: 'One to three rules are chosen, such as “turns 45° clockwise” or “gains a side”, and run for five steps. Four figures are shown. Each wrong option breaks exactly one rule in one particular way, which is why the program can tell you what is wrong with it.',
  generate(rng, { count }) {
    return retry(() => {
      const rules = pickRules(rng, count, STEPS);
      if (!rules) return null;
      const base = baseFigure(rng, rules);
      if (!allVisible(base, rules, STEPS)) return null;
      const figures = range(STEPS).map((i) => figureAt(base, rules, () => i));
      const answer = lastOf(figures);
      return question(rng, {
        prompt: 'Which figure comes next?',
        layout: 'figures',
        stage: frames([...figures.slice(0, -1).map(draw), '?']),
        right: pictureOption(inkOf(answer)),
        wrong: wrongFigures(rng, answer, rules, STEPS - 1),
        explain: rules.map((rule) => rule.text),
      });
    });
  },
});
