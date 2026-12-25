import { lastOf } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { loopoverMachine, shiftTiles } from '../../machines/loopover.ts';
import type { Shift } from '../../machines/content.ts';
import { playable } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

export default definePuzzle({
  board: 'loopover',
  levels: { easy: { size: 3, moves: 3 }, medium: { size: 4, moves: 6 }, hard: { size: 5, moves: 12 } },
  rules: [
    'Slide whole rows and columns until the tiles are back in order: 1 in the top left, then left to right.',
    'A tile pushed off one edge comes back in at the opposite edge.',
  ],
  made: 'The board starts solved and is scrambled with random slides. Because every slide can be undone, it can always be solved, in at most as many slides as the scramble used.',
  generate(rng, { size, moves }) {
    const solved = Array.from({ length: size * size }, (_, i) => i);
    return retry(() => {
      const scramble: Shift[] = [];
      while (scramble.length < moves) {
        const shift: Shift = {
          line: rng.pick(['row', 'column']),
          index: rng.int(size),
          by: rng.pick([1, -1]),
        };
        // Skip slides that would simply undo or repeat the last one.
        const isRepeat = ({ line, index }: Shift): boolean => line === shift.line && index === shift.index;
        if (scramble.length === 0 || !isRepeat(lastOf(scramble))) scramble.push(shift);
      }
      const tiles = scramble.reduce<readonly number[]>((now, shift) => shiftTiles(now, size, shift), solved);
      const content = { view: { size, tiles, scramble, best: moves } };
      return playable(loopoverMachine(content), content);
    });
  },
});
