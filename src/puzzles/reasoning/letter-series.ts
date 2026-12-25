import { at, range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { ALPHABET } from '../../core/text.ts';
import { question, textOption } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { predictions, showTerms } from './sequences.ts';

const LENGTH = 8;
const ORDINAL = ['first', 'second', 'third'];

/** One letter for each place, as positions in the alphabet: A is 1. */
type Group = readonly number[];
interface Series {
  readonly groups: readonly Group[];
  readonly text: string;
}

const isInAlphabet = (position: number): boolean => position >= 1 && position <= ALPHABET.length;
/** After Z the alphabet starts again. */
const letterAt = (position: number): string => at(ALPHABET, (position + 25) % 26);
const show = (group: Group): string => group.map(letterAt).join('');
const moves = (step: number): string =>
  step === 0 ? 'stays the same' : `moves ${Math.abs(step)} ${step > 0 ? 'forward' : 'back'}`;

type Kind = 'steady' | 'growing' | 'alternating';
/** How far the letter jumps each time. */
function jumps(rng: Rng, kind: Kind): { readonly stepAt: (i: number) => number; readonly text: string } {
  const [a, b] = [rng.between(1, 3), rng.between(1, 4)];
  switch (kind) {
    case 'steady': {
      const by = rng.pick([2, 3, 4, -2, -3]);
      return { stepAt: () => by, text: `Each letter ${moves(by)} in the alphabet.` };
    }
    case 'growing': {
      const stepAt = (i: number): number => a + i;
      return { stepAt, text: `The jumps grow: ${range(4).map(stepAt).join(', ')} and so on.` };
    }
    case 'alternating':
      return {
        stepAt: (i) => (i % 2 === 0 ? a + 2 : b),
        text: `Two jumps take turns: ${a + 2} forward, then ${b} forward.`,
      };
  }
}

/** One letter at a time: the positions in the alphabet follow a number rule. */
function singleLetters(rng: Rng, kinds: readonly Kind[]): Series | null {
  const { stepAt, text } = jumps(rng, rng.pick(kinds));
  let position = stepAt(0) < 0 ? rng.between(18, 26) : rng.between(1, 6);
  const positions = range(LENGTH).map((i) => (position += i === 0 ? 0 : stepAt(i - 1)));
  return positions.every(isInAlphabet) ? { groups: positions.map((n) => [n]), text } : null;
}

/** Groups of letters, where each place in the group moves by its own fixed step. */
function letterGroups(rng: Rng, width: number, mayWrap: boolean): Series | null {
  const steps = range(width).map(() => rng.pick([-3, -2, -1, 1, 2, 3, 4]));
  if (new Set(steps).size === 1) return null;
  const starts = steps.map((step) => (step < 0 ? rng.between(14, 26) : rng.between(1, 10)));
  const groups = range(LENGTH).map((i) => starts.map((start, place) => start + at(steps, place) * i));
  if (!mayWrap && !groups.flat().every(isInAlphabet)) return null;
  return {
    groups,
    text: `${steps.map((step, i) => `The ${at(ORDINAL, i)} letter ${moves(step)}`).join('. ')}.`,
  };
}

/** Could another number rule explain these letters, and lead to a different one? */
function isAmbiguous(shown: readonly Group[], answer: Group): boolean {
  if (answer.length > 1) return false;
  const predicted = predictions(shown.flat()).map(letterAt);
  return predicted.some((letter) => letter !== show(answer));
}

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { make: (rng: Rng) => singleLetters(rng, ['steady', 'growing']) },
    medium: {
      make: (rng: Rng) =>
        rng.chance(0.4) ? singleLetters(rng, ['growing', 'alternating']) : letterGroups(rng, 2, false),
    },
    hard: { make: (rng: Rng) => letterGroups(rng, 3, true) },
  },
  rules: [
    'Find how the letters move through the alphabet, then choose what comes next.',
    'It helps to turn letters into numbers: A is 1, B is 2, up to Z, which is 26. After Z the alphabet starts again at A.',
  ],
  made: 'Letters are treated as numbers from 1 to 26. Each place in a group gets its own step, and each wrong option moves exactly one letter by the wrong amount.',
  generate(rng, { make }) {
    const count = 5;
    return retry(() => {
      const series = make(rng);
      if (!series) return null;
      const shown = series.groups.slice(0, count);
      const answer = at(series.groups, count);
      if (isAmbiguous(shown, answer)) return null;
      const nudged = answer.flatMap((position, place) =>
        ([1, -1] as const).map((by) => {
          const which = answer.length > 1 ? `The ${at(ORDINAL, place)} letter has` : 'It has';
          const way = by > 0 ? 'far forward' : 'far back';
          return {
            ...textOption(show(answer.with(place, position + by))),
            why: `${which} moved one step too ${way}. It should be ${letterAt(position)}.`,
          };
        }),
      );
      return question(rng, {
        prompt: 'What comes next?',
        stage: showTerms([...shown.map(show), '?']),
        right: textOption(show(answer)),
        wrong: [
          {
            ...textOption(show(at(series.groups, count + 1))),
            why: 'That skips a step: it comes after the next one.',
          },
          ...rng.shuffle(nudged),
          { ...textOption(show(at(shown, count - 1))), why: 'That repeats the last one shown.' },
        ],
        explain: [series.text, `So the next one is ${show(answer)}.`],
      });
    });
  },
});
