import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countLoops } from '../support/loops.ts';

test('the loop counter agrees with the published number of loops in small grids', () => {
  // The number of different loops in a grid of n × n squares: https://oeis.org/A140517
  const counted = [1, 2, 3, 4, 5].map((size) => countLoops(size, size, () => null));
  assert.deepEqual(counted, [1, 13, 213, 9349, 1222363]);
});
