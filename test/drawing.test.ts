// Geometry, checked against facts that are known from elsewhere.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { FACES, TURNS, foldNet, oppositePairs } from '../src/drawing/cube.ts';
import {
  LETTERS,
  inkOf,
  letterInk,
  looksSame,
  mirror,
  plainFigure,
  textBox,
  waterImage,
} from '../src/drawing/figure.ts';
import { isSquare, rectanglesIn, trianglesIn } from '../src/drawing/line-art.ts';
import { OPEN_SHEET, baseOf, fold, foldPoint, halfway, unfoldPoint } from '../src/drawing/paper.ts';
import {
  PIECES,
  type Point,
  type Polygon,
  type Segment,
  center,
  mergedOutline,
  moveBy,
  overlap,
  signedArea,
} from '../src/drawing/polygon.ts';
import { must, range } from './support/basics.ts';

const isClose = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
const areaOf = (points: Polygon): number => Math.abs(signedArea(points));

describe('cubes', () => {
  test('there are 24 ways to hold one', () => {
    assert.equal(TURNS.length, 24);
    const poses = TURNS.map((turn) => [turn([1, 0, 0]), turn([0, 1, 0]), turn([0, 0, 1])].join(' | '));
    assert.equal(new Set(poses).size, 24, 'and they are all different');
  });

  test('of the 35 shapes made of six squares, 11 fold into one', () => {
    // Grow every shape square by square, and keep one of each up to turning and flipping.
    const tidy = (cells: readonly Point[]): string => {
      const [left, top] = [Math.min(...cells.map(([x]) => x)), Math.min(...cells.map(([, y]) => y))];
      return cells
        .map(([x, y]) => `${x - left},${y - top}`)
        .toSorted()
        .join(' ');
    };
    const quarter = ([x, y]: Point): Point => [-y, x];
    const flip = ([x, y]: Point): Point => [-x, y];
    const nameOf = (cells: readonly Point[]): string =>
      must(
        [cells, cells.map(flip)]
          .flatMap((side) => {
            const once = side.map(quarter);
            const twice = once.map(quarter);
            return [side, once, twice, twice.map(quarter)];
          })
          .map(tidy)
          .toSorted()[0],
      );
    let shapes: readonly (readonly Point[])[] = [[[0, 0]]];
    for (let size = 1; size < 6; size++) {
      const larger = new Map<string, readonly Point[]>();
      for (const cells of shapes) {
        for (const [x, y] of cells) {
          for (const [nx, ny] of [
            [x + 1, y],
            [x - 1, y],
            [x, y + 1],
            [x, y - 1],
          ] as const) {
            if (cells.some(([a, b]) => a === nx && b === ny)) continue;
            const grown = [...cells, [nx, ny] as const];
            larger.set(nameOf(grown), grown);
          }
        }
      }
      shapes = [...larger.values()];
    }
    assert.equal(shapes.length, 35);
    assert.equal(shapes.filter((cells) => foldNet(cells)).length, 11);
  });

  test('in the net that looks like a cross, every second square of the long bar is opposite', () => {
    // prettier-ignore
    const cross = foldNet([[1, 0], [1, 1], [1, 2], [1, 3], [0, 1], [2, 1]]);
    const pairs = oppositePairs(must(cross));
    assert.deepEqual(pairs, [
      [FACES[0], FACES[2]],
      [FACES[1], FACES[3]],
      [FACES[4], FACES[5]],
    ]);
  });
});

test('letters that look the same in a mirror, or in water', () => {
  const unchanged = (flip: (letter: string) => boolean): string => LETTERS.filter(flip).join('');
  const { width, height } = textBox(1);
  const ink = (letter: string) => letterInk(letter).flat();
  assert.equal(
    unchanged((letter) => looksSame(ink(letter), mirror(ink(letter), width))),
    'AHMTUVXY',
  );
  assert.equal(
    unchanged((letter) => looksSame(ink(letter), waterImage(ink(letter), height))),
    'CDEHKX',
  );
});

test('a square turned by a quarter looks the same, and an arrow does not', () => {
  const isSameAfter = (shape: 'square' | 'arrow', turn: number): boolean =>
    looksSame(inkOf(plainFigure(shape)), inkOf({ ...plainFigure(shape), turn }));
  assert.deepEqual(
    [isSameAfter('square', 2), isSameAfter('square', 1), isSameAfter('arrow', 2)],
    [true, false, false],
  );
});

test('counting shapes in line drawings', () => {
  const line = (x1: number, y1: number, x2: number, y2: number): Segment => [
    [x1, y1],
    [x2, y2],
  ];
  const box = [line(0, 0, 3, 0), line(3, 0, 3, 3), line(3, 3, 0, 3), line(0, 3, 0, 0)];
  const diagonals = [line(0, 0, 3, 3), line(3, 0, 0, 3)];
  assert.equal(trianglesIn([...box, ...diagonals]).length, 8, 'a square with both diagonals');
  const sheet = range(4).flatMap((n) => [line(0, n, 3, n), line(n, 0, n, 3)]);
  assert.equal(rectanglesIn(sheet).length, 36, 'rectangles in a 3×3 grid');
  assert.equal(rectanglesIn(sheet).filter(isSquare).length, 14, 'squares in a 3×3 grid');
});

test('paper: folding and unfolding are opposites', () => {
  const creases = halfway(baseOf(OPEN_SHEET));
  assert.equal(creases.length, 8, 'a square folds in half along four lines, in two directions each');
  for (const crease of creases) {
    const once = must(fold(OPEN_SHEET, crease));
    assert.equal(once.layers.length, 2);
    const twice = must(fold(once, must(halfway(baseOf(once))[0])));
    assert.equal(twice.layers.length, 4);
    // Paper does not stretch.
    assert.ok(
      isClose(
        twice.layers.reduce((all, { points }) => all + areaOf(points), 0),
        84 * 84,
      ),
    );
    for (const layer of twice.layers) {
      const spot = center(layer.points);
      const [x, y] = foldPoint(twice, layer, unfoldPoint(twice, layer, spot));
      assert.ok(isClose(x, spot[0]) && isClose(y, spot[1]));
    }
  }
});

test('tangram: seven pieces of area 8, and one clean outline around shapes that touch', () => {
  assert.ok(
    isClose(
      PIECES.reduce((all, { points }) => all + areaOf(points), 0),
      8,
    ),
  );
  const square: Polygon = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const [loop, ...others] = mergedOutline([square, moveBy(square, 1, 0), moveBy(square, 0, 1)]);
  assert.equal(others.length, 0);
  assert.ok(isClose(areaOf(must(loop)), 3), 'the borders between them are gone');
  assert.ok(isClose(overlap(square, moveBy(square, 0.5, 0.5)), 0.25));
  assert.equal(overlap(square, moveBy(square, 1, 0)), 0, 'neighbors do not overlap');
});
