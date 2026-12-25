import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '../../src/core/random.ts';
import { SCENES } from '../../src/drawing/pictures.ts';
import type { Peg } from '../../src/machines/content.ts';
import { ascending, isDifferent, must, range } from '../support/basics.ts';
import { type Point, distance, pointOn } from '../support/drawings.ts';
import { checkFamily, on } from '../support/family.ts';
import { fewestMoves } from '../support/moves.ts';
import { flood, squaresOf } from '../support/squares.ts';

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

// ---- Tangram ----

type Shape = readonly Point[];
const sidesOf = (shape: Shape) => shape.map((from, i) => ({ from, to: must(shape[(i + 1) % shape.length]) }));
const areaOf = (shape: Shape): number =>
  Math.abs(sidesOf(shape).reduce((sum, { from, to }) => sum + from[0] * to[1] - to[0] * from[1], 0)) / 2;
/** Is the point inside, at least `margin` away from every side? */
function isWellInside(shape: Shape, [x, y]: Point, margin: number): boolean {
  const far = sidesOf(shape).map(
    ({ from, to }) =>
      ((to[0] - from[0]) * (y - from[1]) - (to[1] - from[1]) * (x - from[0])) / distance(from, to),
  );
  return far.every((d) => d > margin) || far.every((d) => d < -margin);
}
/** Do two pieces share a stretch of border, and not just a corner? Then a step off one side leads into the other. */
const doTouch = (a: Shape, b: Shape): boolean =>
  sidesOf(a).some((side) =>
    range(19).some((n) => {
      const [x, y] = pointOn(side, (n + 1) / 20);
      const [dx, dy] = [(side.to[1] - side.from[1]) * 1e-3, (side.from[0] - side.to[0]) * 1e-3];
      return isWellInside(b, [x + dx, y + dy], 0) || isWellInside(b, [x - dx, y - dy], 0);
    }),
  );
const R = Math.SQRT2;
/** The sides of the seven classic pieces: five triangles, a square and a parallelogram. */
const CLASSIC = [
  [2, 2, 2 * R],
  [2, 2, 2 * R],
  [R, R, 2],
  [1, 1, R],
  [1, 1, R],
  [1, 1, 1, 1],
  [1, 1, R, R],
];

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

  'tangram-puzzle': on('tangram', ({ view: { target, width, height, fixed } }) => {
    const lengths = (sides: readonly number[]): string =>
      sides
        .toSorted(ascending)
        .map((n) => n.toFixed(4))
        .join();
    assert.deepEqual(
      target.map((shape) => lengths(sidesOf(shape).map(({ from, to }) => distance(from, to)))),
      CLASSIC.map(lengths),
      'these are the seven classic pieces',
    );
    // Positions are rounded to nine digits, so the area is not exact either.
    const area = target.map(areaOf).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(area - 8) < 1e-7, 'they have an area of 8');
    // Drop a fine net of points over the shape. None of them may be inside two pieces.
    for (let x = 0.013; x < width; x += 0.05) {
      for (let y = 0.017; y < height; y += 0.05) {
        const inside = target.filter((shape) => isWellInside(shape, [x, y], 1e-6));
        assert.ok(inside.length < 2, `pieces overlap at ${x}, ${y}`);
      }
    }
    const beside = (i: number): number[] =>
      range(target.length).filter((j) => doTouch(must(target[i]), must(target[j])));
    assert.equal(flood(beside, 0, () => true).size, 7, 'it is all one shape');
    assert.ok(isDifferent(fixed) && fixed.every((piece) => piece in target));
  }),
});

test('every picture for the sliding puzzle can be drawn', () => {
  for (const [name, draw] of Object.entries(SCENES)) {
    const picture = draw(createRng(name));
    assert.ok(picture.length > 400, name);
    assert.doesNotMatch(picture, /undefined|NaN/, name);
  }
});
