import { retry } from '../../core/random.ts';
import { type Figure, ROOMY, type Shape, draw, inkOf, looksSame } from '../../drawing/figure.ts';
import type { Markup } from '../../machines/content.ts';
import { pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allVisible, baseFigure, figureAt, pickRules, wrongFigures } from './changes.ts';

/** Every pointed shape has a pointed partner, so that a turn shows on both. */
const PARTNERS: Readonly<Partial<Record<Shape, Shape>>> = {
  arrow: 'teardrop',
  teardrop: 'arrow',
  flag: 'L-shape',
  'L-shape': 'flag',
  'half circle': 'arrow',
};

const pair = (from: Markup, to: Markup): Markup =>
  `<div class="pair"><div class="frame">${from}</div><span class="becomes" role="img" aria-label="becomes">→</span><div class="frame${to === '?' ? ' missing' : ''}">${to}</div></div>`;

export default definePuzzle({
  board: 'choice',
  levels: { easy: { count: 1 }, medium: { count: 2 }, hard: { count: 3 } },
  rules: [
    'The first figure turns into the second. Change the third figure in exactly the same way.',
    'Name every change you can see between the first pair before you look at the options.',
  ],
  made: 'A set of changes is chosen and applied to two different starting figures. The wrong options miss one of the changes, overdo it, or change something that should have stayed the same.',
  generate(rng, { count }) {
    return retry(() => {
      // Only changes that still make sense when the second pair starts from a different figure.
      const rules = pickRules(rng, count, 2, ['turn', 'spot', 'dots', 'size', 'fill', 'inner', 'flip']);
      if (!rules) return null;
      const first = baseFigure(rng, rules);
      const shape = PARTNERS[first.shape] ?? rng.pick(ROOMY.filter((other) => other !== first.shape));
      const second = { ...first, shape, inner: ROOMY.includes(shape) ? first.inner : null };
      const isVisible = [first, second].every((base) => allVisible(base, rules, 2));
      if (!isVisible || looksSame(inkOf(first), inkOf(second))) return null;
      const change = (base: Figure) =>
        [figureAt(base, rules, () => 0), figureAt(base, rules, () => 1)] as const;
      const [firstBefore, firstAfter] = change(first);
      const [secondBefore, answer] = change(second);
      return question(rng, {
        prompt: 'Which figure completes the second pair?',
        layout: 'figures',
        stage: `<div class="pairs">${pair(draw(firstBefore), draw(firstAfter))}${pair(draw(secondBefore), '?')}</div>`,
        right: pictureOption(inkOf(answer)),
        wrong: wrongFigures(rng, answer, rules, 1, {
          ...pictureOption(inkOf(firstAfter)),
          why: 'This is the second figure again. The change has to be applied to the third one.',
        }),
        explain: rules.map((rule) => rule.once),
      });
    });
  },
});
