// Geometry, checked against facts that are known from elsewhere.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inkOf, looksSame, plainFigure } from '../src/drawing/figure.ts';

test('a square turned by a quarter looks the same, and an arrow does not', () => {
  const isSameAfter = (shape: 'square' | 'arrow', turn: number): boolean =>
    looksSame(inkOf(plainFigure(shape)), inkOf({ ...plainFigure(shape), turn }));
  assert.deepEqual(
    [isSameAfter('square', 2), isSameAfter('square', 1), isSameAfter('arrow', 2)],
    [true, false, false],
  );
});
