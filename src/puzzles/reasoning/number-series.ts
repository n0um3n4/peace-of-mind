import { at, lastOf } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { question, textOption } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { SEQUENCE_LEVELS, predictions, showTerms } from './sequences.ts';

export default definePuzzle({
  board: 'choice',
  levels: SEQUENCE_LEVELS,
  rules: ['Find the rule that links the numbers, then choose the number that comes next.'],
  made: 'A rule is picked and run forward to make the numbers. Every other rule in the collection is then tried on them: if a second rule also fits but predicts something else, the question is ambiguous and gets thrown away.',
  generate(rng, { rules, shown }) {
    return retry(() => {
      const { list, text, slips } = rng.pick(rules).make(rng);
      const all = list(shown + 2);
      const terms = all.slice(0, shown);
      if (all.some((n) => n < 0 || n > 9999) || new Set(terms).size < shown) return null;
      const [answer, last] = [at(all, shown), lastOf(terms)];
      const predicted = predictions(terms);
      if (predicted.length !== 1 || predicted[0] !== answer) return null;
      const lastGap = last - at(terms, shown - 2);
      const mistakes = [
        ...(slips?.(terms) ?? []),
        { value: last + lastGap, why: `That repeats the last gap of ${lastGap}, but the gap changes.` },
        { value: lastOf(all), why: 'That skips a step: it is the number after the next one.' },
        {
          value: answer + rng.pick([-1, 1]),
          why: `Close, but the arithmetic is off by one. The rule gives ${answer}.`,
        },
        {
          value: answer + rng.pick([-10, 10]),
          why: `The last digit is right, but the tens are off. The rule gives ${answer}.`,
        },
        {
          value: answer + rng.pick([-2, 2, 3]),
          why: `Close, but following the rule exactly gives ${answer}.`,
        },
      ];
      return question(rng, {
        prompt: 'Which number comes next?',
        stage: showTerms([...terms, '?']),
        right: textOption(String(answer)),
        wrong: mistakes
          .filter(({ value }) => value > 0)
          .map(({ value, why }) => ({ ...textOption(String(value)), why })),
        explain: [text, `So after ${last} comes ${answer}.`],
      });
    });
  },
});
