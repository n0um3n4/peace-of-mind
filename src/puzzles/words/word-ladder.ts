import { at, lastOf } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { LADDER_WORDS } from '../../data/themes.ts';
import { ladderMachine } from '../../machines/ladder.ts';
import { playable } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const difference = (a: string, b: string): number => [...a].filter((letter, i) => letter !== b[i]).length;

export default definePuzzle({
  board: 'ladder',
  levels: {
    easy: { length: 3, rungs: 5, missing: [2] },
    medium: { length: 4, rungs: 5, missing: [1, 3] },
    hard: { length: 4, rungs: 6, missing: [1, 2, 3, 4] },
  },
  rules: [
    'Fill in the missing rungs. Each word differs from the one above it by exactly one letter.',
    'The other letters stay where they are.',
    'Any real words that work are accepted, not just the ones the program had in mind.',
  ],
  made: 'Everyday words are linked whenever they differ by one letter, and a random walk along those links makes the ladder. The walk must keep moving away from its start, so there is never a shortcut that skips a rung.',
  generate(rng, { length, rungs, missing }: { length: 3 | 4; rungs: number; missing: readonly number[] }) {
    const words = LADDER_WORDS[length];
    return retry(() => {
      const ladder = [rng.pick(words)];
      while (ladder.length < rungs) {
        const next = words.filter(
          (word) =>
            difference(word, lastOf(ladder)) === 1 &&
            ladder.slice(0, -1).every((earlier) => difference(word, earlier) > 1),
        );
        if (next.length === 0) return null;
        ladder.push(rng.pick(next));
      }
      if (difference(at(ladder, 0), lastOf(ladder)) < Math.min(length, 3)) return null;
      const answer = ladder.map((word) => word.toUpperCase());
      const content = {
        view: { rungs: answer.map((word, i) => (missing.includes(i) ? null : word)) },
        answer,
      };
      return playable(ladderMachine(content), content);
    });
  },
});
