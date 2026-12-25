// Geometry, checked against facts that are known from elsewhere.
import assert from 'node:assert/strict';
import { test } from 'node:test';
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
