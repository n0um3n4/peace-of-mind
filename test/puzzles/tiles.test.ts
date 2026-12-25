import assert from 'node:assert/strict';
import type { Peg } from '../../src/machines/content.ts';
import { checkFamily, on } from '../support/family.ts';
import { fewestMoves } from '../support/moves.ts';

checkFamily('tiles', {
  'tower-of-hanoi': on('hanoi', ({ view: { pegs, goal, best } }) => {
    // With seven discs there are only 3⁷ = 2187 positions, so this tries them all.
    const next = (discs: readonly Peg[]): Peg[][] =>
      ([0, 1, 2] as const).flatMap((from) =>
        ([0, 1, 2] as const).flatMap((to) => {
          // Discs are listed from small to large, so the first one on a peg is on top.
          const [disc, onto] = [discs.indexOf(from), discs.indexOf(to)];
          return disc >= 0 && (onto < 0 || disc < onto) ? [discs.with(disc, to)] : [];
        }),
      );
    assert.equal(
      fewestMoves(pegs, next, (discs) => discs.every((peg) => peg === goal)),
      best,
    );
  }),
});
