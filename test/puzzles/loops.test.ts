import assert from 'node:assert/strict';
import { test } from 'node:test';
import { must, range } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { countLoops, isComplete, netOf } from '../support/loops.ts';

test('the loop counter agrees with the published number of loops in small grids', () => {
  // The number of different loops in a grid of n × n squares: https://oeis.org/A140517
  const counted = [1, 2, 3, 4, 5].map((size) => countLoops(size, size, () => null));
  assert.deepEqual(counted, [1, 13, 213, 9349, 1222363]);
});

checkFamily('loops', {
  slitherlink: on('lines', ({ view, answer }) => {
    const { width, height, links } = view;
    isComplete(view);
    const numbers = new Map(must(view.texts).map(({ x, y, text }) => [`${x},${y}`, Number(text)]));
    const numberAt = (x: number, y: number): number | null => numbers.get(`${x},${y}`) ?? null;
    assert.equal(countLoops(width, height, numberAt), 1, 'exactly one loop fits all numbers');

    // And the stored answer is that loop.
    const net = netOf(view);
    assert.ok(net.hasLoop(answer.links));
    assert.ok(
      !range(view.nodes.length).some((dot) => net.isLoose(answer.links, dot)),
      'it has no loose ends',
    );
    assert.ok(!links.some((_, link) => net.closesEarly(answer.links, link)), 'it is all one loop');
    for (const { x, y, text } of must(view.texts)) {
      const topLeft = y * (width + 1) + x;
      const bottomRight = topLeft + width + 2;
      const sides = [
        net.toward(topLeft, 1, 0),
        net.toward(topLeft, 0, 1),
        net.toward(bottomRight, -1, 0),
        net.toward(bottomRight, 0, -1),
      ];
      const drawn = sides.filter((side) => answer.links[must(side)] === 1);
      assert.equal(drawn.length, Number(text), `the ${text} at ${x}, ${y}`);
    }
  }),
});
