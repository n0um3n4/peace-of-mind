// Geometry, checked against facts that are known from elsewhere.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { TURNS } from '../src/drawing/cube.ts';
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
import { OPEN_SHEET, baseOf, fold, foldPoint, halfway, unfoldPoint } from '../src/drawing/paper.ts';
import { type Polygon, center, signedArea } from '../src/drawing/polygon.ts';
import { must } from './support/basics.ts';

const isClose = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
const areaOf = (points: Polygon): number => Math.abs(signedArea(points));

describe('cubes', () => {
  test('there are 24 ways to hold one', () => {
    assert.equal(TURNS.length, 24);
    const poses = TURNS.map((turn) => [turn([1, 0, 0]), turn([0, 1, 0]), turn([0, 0, 1])].join(' | '));
    assert.equal(new Set(poses).size, 24, 'and they are all different');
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
