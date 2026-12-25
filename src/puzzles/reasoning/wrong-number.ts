import { at, range } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { exactlyOne } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { SEQUENCE_LEVELS, predictions, showTerms } from './sequences.ts';

type Numbers = readonly number[];
const followsARule = (list: Numbers): boolean => predictions(list).length > 0;

/** The positions where changing that one number, and nothing else, would mend the list. */
function suspects(terms: Numbers): number[] {
  const highest = Math.max(...terms) * 2 + 10;
  const canBeMendedAt = (i: number): boolean =>
    range(highest).some((value) => followsARule(terms.with(i, value + 1)));
  return range(terms.length).filter(canBeMendedAt);
}

export default definePuzzle({
  board: 'choice',
  levels: SEQUENCE_LEVELS,
  rules: [
    'One number in the list breaks the rule that all the others follow. Choose the one that does not belong.',
  ],
  made: 'A correct sequence is made and one number is changed. The program then checks that no other single number could be blamed instead: it tries to mend the list at every other position with every plausible value.',
  generate(rng, { rules, shown }) {
    return retry(() => {
      const { list, text } = rng.pick(rules).make(rng);
      const right = list(shown + 1);
      const isPlain = right.every((n) => n >= 1 && n <= 400) && new Set(right).size === right.length;
      if (!isPlain || !followsARule(right)) return null;
      const place = rng.between(1, right.length - 2);
      const wrong = at(right, place) + rng.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
      const terms = right.with(place, wrong);
      if (wrong < 1 || new Set(terms).size < terms.length) return null;
      return exactlyOne([suspects(terms)], () => ({
        view: {
          prompt: 'Which number is wrong?',
          stage: showTerms(terms),
          layout: 'text',
          options: terms.map((n, i) => ({
            html: String(n),
            why:
              i === place
                ? 'Correct.'
                : `${n} fits the rule. Test the numbers on either side of each suspect.`,
          })),
        },
        answer: place,
        explain: [
          text,
          `The list should read ${right.join(', ')}, so ${wrong} should be ${at(right, place)}.`,
        ],
      }));
    });
  },
});
