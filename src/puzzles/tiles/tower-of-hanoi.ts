import { range } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { PEGS, fewestMoves, hanoiMachine } from '../../machines/hanoi.ts';
import type { Peg } from '../../machines/content.ts';
import { playable } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const [LEFT, , RIGHT] = PEGS;

export default definePuzzle({
  board: 'hanoi',
  levels: {
    easy: { discs: [3, 4], least: 5, most: 15 },
    medium: { discs: [4, 5], least: 14, most: 31 },
    hard: { discs: [6, 7], least: 40, most: 127 },
  },
  rules: [
    'Move the whole tower to the peg on the right.',
    'Move one disc at a time, and only the top disc of a peg.',
    'Never put a larger disc on a smaller one.',
  ],
  made: 'Any way of spreading the discs over the pegs is a legal position, because each peg can always be stacked in order of size. So the start is random, and the fewest moves is worked out exactly from the largest disc down.',
  generate(rng, { discs, least, most }) {
    return retry(() => {
      const count = rng.pick(discs);
      // One time in three, use the classic start with the full tower on the left.
      const isClassic = rng.chance(1 / 3);
      const pegs = range(count).map((): Peg => (isClassic ? LEFT : rng.pick(PEGS)));
      const best = fewestMoves(pegs, RIGHT);
      if (best < least || best > most) return null;
      const content = { view: { pegs, goal: RIGHT, best } };
      return playable(hanoiMachine(content), content);
    });
  },
});
