import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '../../src/core/random.ts';
import { SCENES } from '../../src/drawing/pictures.ts';
import type { Peg } from '../../src/machines/content.ts';
import { ascending, must, range } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { fewestMoves } from '../support/moves.ts';
import { squaresOf } from '../support/squares.ts';

// ---- Sliding ----

/** How far every 3×3 board is from solved. Found by walking outwards from the solved board, once. */
let distances: ReadonlyMap<string, number> | undefined;
function measureBoards(): ReadonlyMap<string, number> {
  const grid = squaresOf({ width: 3, height: 3 });
  const far = new Map([['123456780', 0]]);
  // A map can grow while we walk through it.
  for (const [board, moves] of far) {
    const gap = board.indexOf('0');
    for (const from of grid.sides(gap)) {
      const next = Array.from(board).with(gap, must(board[from])).with(from, '0').join('');
      if (!far.has(next)) far.set(next, moves + 1);
    }
  }
  // Half of all 9! arrangements can be solved, which is a known result.
  assert.equal(far.size, 181_440);
  return far;
}

const sliding = on('slide', ({ view: { size, tiles, trail, best, picture } }) => {
  const solved = [...range(size * size).slice(1), 0];
  assert.deepEqual(tiles.toSorted(ascending), range(size * size));
  // Walk the gap back along its trail. That has to be a chain of real moves, and in the end the board is solved.
  const grid = squaresOf({ width: size, height: size });
  const board = [...tiles];
  let gap = must(trail.at(-1));
  assert.equal(board[gap], 0);
  for (const next of trail.slice(0, -1).toReversed()) {
    assert.ok(grid.sides(gap).includes(next), 'the gap moves one square at a time');
    [board[gap], board[next]] = [must(board[next]), 0];
    gap = next;
  }
  assert.deepEqual(board, solved);
  distances ??= measureBoards();
  assert.equal(best, size === 3 ? distances.get(tiles.join('')) : null);
  if (picture !== undefined) assert.doesNotMatch(picture, /undefined|NaN|<script|href/);
});

checkFamily('tiles', {
  'sliding-puzzle': sliding,
  'picture-sliding-puzzle': sliding,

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

test('every picture for the sliding puzzle can be drawn', () => {
  for (const [name, draw] of Object.entries(SCENES)) {
    const picture = draw(createRng(name));
    assert.ok(picture.length > 400, name);
    assert.doesNotMatch(picture, /undefined|NaN/, name);
  }
});
