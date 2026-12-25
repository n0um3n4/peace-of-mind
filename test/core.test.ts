// The foundations: numbers, grids and readers, checked against facts that are known from elsewhere.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { at } from '../src/core/address.ts';
import { createGrid, groupsOf, randomRegions } from '../src/core/grid.ts';
import { randomLatin } from '../src/core/latin.ts';
import { createLattice, outline, randomBlob } from '../src/core/lattice.ts';
import {
  fromJson,
  listOf,
  nullOr,
  oneOf,
  recordOf,
  shapeOf,
  textLike,
  trueOrFalse,
  wholeNumber,
} from '../src/core/parse.ts';
import { createRng, retry } from '../src/core/random.ts';
import { angleOf, cos, hypot, sin } from '../src/core/steady.ts';
import { sumLists } from '../src/core/sums.ts';
import { count, joined } from '../src/core/text.ts';
import { ascending, range, upTo } from './support/basics.ts';

describe('random numbers', () => {
  test('the same seed gives the same numbers, and another seed gives others', () => {
    const thousand = (seed: string): number[] => {
      const { next } = createRng(seed);
      return range(1000).map(next);
    };
    const numbers = thousand('same');
    assert.deepEqual(thousand('same'), numbers);
    assert.notDeepEqual(thousand('other'), numbers);
    assert.ok(numbers.every((n) => n >= 0 && n < 1));
  });

  test('a die made from them is fair', () => {
    const { int } = createRng('die');
    const throws = range(6).map(() => 0);
    // Each side should come up about 10,000 times. 450 more or less is five standard deviations.
    for (let i = 0; i < 60_000; i++) {
      const side = int(6);
      throws[side] = (throws[side] ?? 0) + 1;
    }
    assert.ok(
      throws.every((n) => Math.abs(n - 10_000) < 450),
      String(throws),
    );
  });

  test('shuffling loses nothing, and every order is equally likely', () => {
    const { shuffle, between } = createRng('cards');
    assert.deepEqual(shuffle(range(52)).toSorted(ascending), range(52));
    const orders = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const order = shuffle('abc').join('');
      orders.set(order, (orders.get(order) ?? 0) + 1);
    }
    assert.equal(orders.size, 6);
    assert.ok([...orders.values()].every((n) => Math.abs(n - 1000) < 150));
    const seen = new Set(range(200).map(() => between(3, 5)));
    assert.deepEqual([...seen].toSorted(ascending), [3, 4, 5], 'both ends of a range are included');
  });

  test('retry gives up after a number of tries, never after a time', () => {
    let tries = 0;
    assert.equal(
      retry(() => (++tries === 7 ? 'made' : null)),
      'made',
    );
    assert.throws(() => retry(() => null, 5), /No valid puzzle in 5 tries/);
  });
});

test('angles are exact where the exact value is known', () => {
  assert.deepEqual([cos(60), sin(30), cos(90), angleOf(1, 1), hypot(3, 4)], [0.5, 0.5, 0, 45, 5]);
});

test('sums: 45 is made of all nine digits, and 4 in two digits only of 1 and 3', () => {
  assert.equal(sumLists(9, 45).length, 362_880, 'in every order');
  assert.deepEqual(sumLists(2, 4), [
    [1, 3],
    [3, 1],
  ]);
  assert.deepEqual(sumLists(2, 18), [], '9 + 9 would use a digit twice');
});

describe('grids', () => {
  test('squares know their neighbors', () => {
    const grid = createGrid(4, 3);
    const names = (cells: readonly Parameters<typeof grid.name>[0][]): string =>
      cells.map(grid.name).toSorted().join(' ');
    const corner = grid.cellAt(3, 2);
    assert.equal(grid.name(corner), 'R3C4');
    assert.equal(names(at(grid.sides, corner)), 'R2C4 R3C3');
    assert.equal(names(at(grid.around, corner)), 'R2C3 R2C4 R3C3');
    assert.equal(names(grid.ray(corner, [-1, 0])), 'R3C1 R3C2 R3C3');
    assert.throws(() => grid.cellAt(0, 3), RangeError, 'nothing outside the grid has an address');
  });

  test('regions cover the grid, hang together and have the size that was asked for', () => {
    const grid = createGrid(8);
    for (const seed of upTo(50)) {
      const wanted = { min: 3, max: 6, scraps: 'merge' } as const;
      const regions = randomRegions(grid, createRng(`regions ${seed}`), wanted);
      if (!regions) continue; // allowed: some corner was boxed in
      assert.deepEqual(regions.flat().toSorted(ascending), grid.cells, 'every square once');
      for (const region of regions) {
        assert.ok(region.length >= 3 && region.length <= 6, String(region.length));
        assert.equal(groupsOf(grid, (cell) => region.includes(cell)).length, 1);
      }
    }
  });

  test('a Latin square has every number once in each row and column', () => {
    const values = randomLatin(7, createRng('latin'));
    const { rows, columns } = createGrid(7);
    for (const line of [...rows, ...columns]) {
      assert.deepEqual(line.map((cell) => at(values, cell)).toSorted(ascending), upTo(7));
    }
  });

  test('the outline of a blob is one closed loop', () => {
    const lattice = createLattice(createGrid(9));
    for (const seed of upTo(50)) {
      const blob = randomBlob(lattice, createRng(`blob ${seed}`), { fill: 0.6, branching: 0.3 });
      const loop = outline(lattice, blob);
      const drawn = lattice.links.filter((link) => at(loop, link) === 1);
      const lengths = lattice.points.cells.map(
        (point) => at(lattice.linksAt, point).filter((link) => at(loop, link) === 1).length,
      );
      assert.ok(
        lengths.every((n) => n === 0 || n === 2),
        'no loose ends and no branches',
      );
      // Walk along it from any point. If everything drawn is on the way, there is only one loop.
      const [first] = drawn;
      assert.ok(first !== undefined);
      let [last, point] = [first, at(lattice.ends, first)[1]];
      let steps = 1;
      for (;;) {
        const next = at(lattice.linksAt, point).find((link) => link !== last && at(loop, link) === 1);
        assert.ok(next !== undefined);
        if (next === first) break;
        const [a, b] = at(lattice.ends, next);
        [last, point] = [next, a === point ? b : a];
        steps++;
      }
      assert.equal(steps, drawn.length);
    }
  });
});

describe('reading data that cannot be trusted', () => {
  const readPoint = shapeOf({ x: wholeNumber(0, 9), y: wholeNumber(0, 9) });

  test('good data comes back as it is', () => {
    assert.deepEqual(readPoint({ x: 3, y: 4 }), { x: 3, y: 4 });
    assert.deepEqual(listOf(readPoint)([{ x: 1, y: 2 }]), [{ x: 1, y: 2 }]);
    assert.equal(nullOr(oneOf(['a', 'b']))('b'), 'b');
    assert.equal(nullOr(oneOf(['a', 'b']))(null), null);
    assert.equal(textLike(/^[a-z]+$/)('abc'), 'abc');
    assert.equal(trueOrFalse(false), false, 'false is a value, not a failure');
  });

  test('anything else comes back as undefined', () => {
    for (const data of [null, undefined, 5, 'x', [], {}, { x: 3 }, { x: 3, y: '4' }, { x: 3, y: 10 }])
      assert.equal(readPoint(data), undefined);
    for (const n of [-1, 10, 1.5, NaN, Infinity, '5', null])
      assert.equal(wholeNumber(0, 9)(n), undefined, String(n));
    assert.equal(listOf(readPoint)([{ x: 1, y: 2 }, null]), undefined, 'one bad item spoils a list');
    assert.equal(listOf(readPoint)({ length: 0 }), undefined);
    assert.equal(fromJson('{"x":'), undefined);
  });

  test('unknown fields are dropped, and so are bad entries of a record', () => {
    assert.deepEqual(readPoint({ x: 3, y: 4, z: 5 }), { x: 3, y: 4 });
    const readTotals = recordOf(oneOf(['easy', 'hard']), wholeNumber(0, 99));
    assert.deepEqual(readTotals({ easy: 2, hard: -1, other: 3 }), { easy: 2 });
    // A field that only looks like it is there, because every object has it.
    assert.equal(shapeOf({ toString: textLike(/./) })({}), undefined);
    assert.deepEqual(readTotals(fromJson('{"__proto__": {"easy": 5}, "easy": 1}')), { easy: 1 });
  });
});

test('sentences count and list things the way people do', () => {
  assert.deepEqual(
    [count(1, 'move'), count(2, 'move'), count(0, 'try', 'tries')],
    ['1 move', '2 moves', '0 tries'],
  );
  assert.equal(joined(['the goat']), 'the goat');
  assert.equal(joined(['the goat', 'the hen', 'the corn']), 'the goat, the hen and the corn');
});
