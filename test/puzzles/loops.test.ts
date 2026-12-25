import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LinesContent } from '../../src/machines/content.ts';
import { groupsIn, must, range } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { countLoops, isComplete, netOf } from '../support/loops.ts';
import { type Values, isOnlySolution, solutionsOf } from '../support/search.ts';
import { squaresOf } from '../support/squares.ts';

type View = LinesContent['view'];
type Way = readonly [dx: number, dy: number];
const ACROSS: readonly Way[] = [
  [-1, 0],
  [1, 0],
];
const DOWN: readonly Way[] = [
  [0, -1],
  [0, 1],
];
const eitherWay = ({ links }: View): number[][] => links.map(() => [0, 1]);
const textAt = ({ nodes }: View, dot: number, look: 'end' | 'clue'): string | null => {
  const node = must(nodes[dot]);
  return node.look === look ? node.text : null;
};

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

  masyu: on('lines', ({ view, answer }) => {
    isComplete(view);
    const net = netOf(view);
    const canBe = (values: Values, link: number | undefined): boolean =>
      link !== undefined && values[link] !== 0;
    const isDrawn = (values: Values, link: number | undefined): boolean =>
      link !== undefined && values[link] === 1;
    const beside = (dot: number, [dx, dy]: Way) => net.toward(dot, dx, dy);
    /** The link straight on, one dot further. */
    const beyond = (dot: number, way: Way): number | undefined => {
      const link = beside(dot, way);
      return link === undefined ? undefined : beside(net.otherEnd(link, dot), way);
    };
    /** Through a white pearl the line goes straight on, and turns right before it or right after it. */
    const canPassWhite = (values: Values, dot: number): boolean =>
      [
        [ACROSS, DOWN],
        [DOWN, ACROSS],
      ].some(
        ([along = [], across = []]) =>
          along.every((way) => canBe(values, beside(dot, way))) &&
          !across.some((way) => isDrawn(values, beside(dot, way))) &&
          !along.every((way) => isDrawn(values, beyond(dot, way))),
      );
    /** At a black pearl the line turns, and goes straight on for one more dot both ways. */
    const canPassBlack = (values: Values, dot: number): boolean =>
      ACROSS.some((one) =>
        DOWN.some((two) =>
          [one, two].every(
            ([dx, dy]) =>
              canBe(values, beside(dot, [dx, dy])) &&
              canBe(values, beyond(dot, [dx, dy])) &&
              !isDrawn(values, beside(dot, [-dx, -dy])),
          ),
        ),
      );
    const pearls = view.nodes.flatMap(({ look }, dot) => {
      if (look !== 'white' && look !== 'black') return [];
      const around = [...ACROSS, ...DOWN].flatMap((way) => [beside(dot, way), beyond(dot, way)]);
      return [{ around, canPass: look === 'white' ? canPassWhite : canPassBlack, dot }];
    });
    const pearlsAt = view.links.map((_, link) => pearls.filter(({ around }) => around.includes(link)));
    const broken = (values: Values, link: number): boolean =>
      must(view.links[link]).some((dot) => net.isLoose(values, dot)) ||
      must(pearlsAt[link]).some(({ canPass, dot }) => !canPass(values, dot)) ||
      net.closesEarly(values, link);
    const solutions = solutionsOf(eitherWay(view), { broken, first: net.first, finished: net.hasLoop });
    isOnlySolution(solutions, answer.links);
  }),

  yajilin: on('lines', ({ view, answer }) => {
    isComplete(view);
    const net = netOf(view);
    const grid = squaresOf(view);
    // Two kinds of things to decide: first all links, then for every square whether it is shaded.
    const links = view.links.length;
    const isShaded = (values: Values, square: number): number | null => values[links + square] ?? null;
    const isClue = (square: number): boolean => textAt(view, square, 'clue') !== null;
    const ways: Readonly<Record<string, Way>> = { '←': [-1, 0], '→': [1, 0], '↑': [0, -1], '↓': [0, 1] };
    const clues = grid.list.flatMap((square) => {
      const text = textAt(view, square, 'clue');
      if (text === null) return [];
      const [total, arrow = ''] = groupsIn(text, /^(\d)([←→↑↓])$/);
      const [dx, dy] = must(ways[arrow]);
      return [{ total: Number(total), cells: grid.look(square, dx, dy) }];
    });
    const fits = (values: Values, square: number): boolean => {
      const drawn = net.drawnAt(values, square);
      if (isClue(square) || isShaded(values, square) === 1) return drawn === 0;
      if (isShaded(values, square) === 0) return drawn <= 2 && drawn + net.openAt(values, square) >= 2;
      return drawn <= 2;
    };
    const canHold = (values: Values, { total, cells }: (typeof clues)[number]): boolean => {
      const shaded = cells.filter((cell) => isShaded(values, cell) === 1).length;
      const open = cells.filter((cell) => isShaded(values, cell) === null).length;
      return shaded <= total && shaded + open >= total;
    };
    const broken = (values: Values, i: number): boolean => {
      if (i < links)
        return must(view.links[i]).some((square) => !fits(values, square)) || net.closesEarly(values, i);
      const square = i - links;
      const touches = grid.sides(square).some((other) => isShaded(values, other) === 1);
      if (!fits(values, square) || (values[i] === 1 && touches)) return true;
      return clues.some((clue) => clue.cells.includes(square) && !canHold(values, clue));
    };
    const domains = [...eitherWay(view), ...grid.list.map((square) => (isClue(square) ? [0] : [0, 1]))];
    const solutions = solutionsOf(domains, { broken, first: net.first, finished: net.hasLoop });
    isOnlySolution(solutions, [...answer.links, ...must(answer.shaded)]);
  }),

  numberlink: on('lines', ({ view, answer }) => {
    isComplete(view);
    const net = netOf(view);
    const label = (dot: number): string | null => textAt(view, dot, 'end');
    const labels = range(view.nodes.length).flatMap((dot) => label(dot) ?? []);
    assert.ok(
      labels.every((name) => labels.filter((other) => other === name).length === 2),
      'every number appears twice',
    );
    const broken = (values: Values, link: number): boolean => {
      // One line leaves each number, and through every other dot goes one line.
      const isOff = must(view.links[link]).some((dot) => {
        const [drawn, wanted] = [net.drawnAt(values, dot), label(dot) === null ? 2 : 1];
        return drawn > wanted || drawn + net.openAt(values, dot) < wanted;
      });
      if (isOff || values[link] !== 1) return isOff;
      const { isClosed, ends } = net.follow(values, link);
      return isClosed || new Set(ends.flatMap((dot) => label(dot) ?? [])).size > 1;
    };
    isOnlySolution(solutionsOf(eitherWay(view), { broken, first: net.first }), answer.links);
  }),
});
