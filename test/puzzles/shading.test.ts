import assert from 'node:assert/strict';
import type { MarksContent } from '../../src/machines/content.ts';
import { must, range, sum } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { type Values, isOnlySolution, solutionsOf, solutionsWithTies } from '../support/search.ts';
import { STRAIGHT, type Squares, flood, squaresOf } from '../support/squares.ts';

const CLEAR = 1;
const FULL = 2; // shaded, a bulb, a star or a mine

const howMany = (values: Values, squares: readonly number[], value: number | null): number =>
  squares.filter((i) => values[i] === value).length;
/** Can these squares still end up with exactly `total` full ones? */
function canHold(values: Values, squares: readonly number[], total: number): boolean {
  const full = howMany(values, squares, FULL);
  return full <= total && full + howMany(values, squares, null) >= total;
}
/** Are all squares with this value still in one piece, if every empty square may help to join them? */
function canJoin(values: Values, grid: Squares, value: number): boolean {
  const start = values.indexOf(value);
  if (start < 0) return true;
  const reach = flood(grid.sides, start, (j) => values[j] === value || values[j] === null);
  return values.every((other, i) => other !== value || reach.has(i));
}
/**
 * For puzzles in which shaded squares never touch: does shading square i cut the rest in two? Whatever gets cut off
 * holds a clear square sooner or later, because it cannot be shaded completely.
 */
function cutsOff(values: Values, grid: Squares, i: number): boolean {
  // A wall needs two ends: shaded squares at its corners, or the edge of the grid. This rules out most squares.
  const ends = howMany(values, grid.around(i), FULL) + (grid.around(i).length < 8 ? 1 : 0);
  if (ends < 2) return false;
  const start = grid.sides(i).find((j) => values[j] !== FULL);
  if (start === undefined) return false;
  const rest = grid.list.length - howMany(values, grid.list, FULL);
  return flood(grid.sides, start, (j) => values[j] !== FULL).size < rest;
}
/** Solves a grid in which some squares (walls, numbers) are not part of the answer and stay clear. */
function hasOnlyAnswer(
  answer: MarksContent['answer'],
  isAsked: (i: number) => boolean,
  broken: (values: Values, i: number) => boolean,
): void {
  const squares = range(answer.length);
  assert.deepEqual(
    squares.filter((i) => answer[i] !== null),
    squares.filter(isAsked),
    'exactly the open squares are asked for',
  );
  const solutions = solutionsOf(
    squares.map((i) => (isAsked(i) ? [CLEAR, FULL] : [CLEAR])),
    { broken },
  );
  isOnlySolution(
    solutions.map((values) => values.map((value, i) => (isAsked(i) ? value : null))),
    answer,
  );
}

/** Every way to put runs of these lengths into a row, with at least one clear square in between. */
function runsIn(length: number, [run, ...rest]: readonly number[]): number[][] {
  if (run === undefined || run === 0) return [range(length).map(() => CLEAR)];
  const later = sum(rest) + rest.length;
  return range(length - run - later + 1).flatMap((start) => {
    const head = [
      ...range(start).map(() => CLEAR),
      ...range(run).map(() => FULL),
      ...(rest.length > 0 ? [CLEAR] : []),
    ];
    return runsIn(length - head.length, rest).map((tail) => [...head, ...tail]);
  });
}

checkFamily('shading', {
  nonogram: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const { rows, columns } = must(view.outside);
    const ties = [
      ...rows.map((runs, y) => ({
        cells: grid.row(y * view.width),
        allowed: runsIn(view.width, runs),
      })),
      ...columns.map((runs, x) => ({ cells: grid.column(x), allowed: runsIn(view.height, runs) })),
    ];
    const domains = grid.list.map(() => [CLEAR, FULL]);
    isOnlySolution(solutionsWithTies(domains, [], ties), answer);
  }),

  nurikabe: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const numberAt = (i: number): number => Number(view.given?.[i] ?? 0);
    const land = sum(grid.list.map(numberAt));
    /** Is this square part of a 2×2 block of water? */
    const isPool = (values: Values, i: number): boolean => {
      const [x, y] = [i % view.width, Math.floor(i / view.width)];
      return [0, -1].some((left) =>
        [0, -1].some((top) =>
          [0, 1, 2, 3].every((n) => {
            const j = grid.at(x + left + (n % 2), y + top + Math.floor(n / 2));
            return j !== undefined && values[j] === FULL;
          }),
        ),
      );
    };
    /** Too many numbers on this island, too large, or no room left to grow? */
    const isBadIsland = (values: Values, i: number): boolean => {
      const island = flood(grid.sides, i, (j) => values[j] === CLEAR);
      const room = flood(grid.sides, i, (j) => values[j] !== FULL).size;
      const [size, ...more] = [...island].map(numberAt).filter((number) => number > 0);
      if (more.length > 0) return true;
      return size === undefined ? room === island.size : island.size > size || room < size;
    };
    hasOnlyAnswer(
      answer,
      (i) => numberAt(i) === 0,
      (values, i) =>
        howMany(values, grid.list, CLEAR) > land ||
        howMany(values, grid.list, FULL) > grid.list.length - land ||
        (values[i] === FULL && isPool(values, i)) ||
        !canJoin(values, grid, FULL) ||
        [i, ...grid.sides(i)].some((j) => values[j] === CLEAR && isBadIsland(values, j)),
    );
  }),

  hitori: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const printed = must(view.printed);
    hasOnlyAnswer(
      answer,
      () => true,
      (values, i) =>
        values[i] === FULL
          ? grid.sides(i).some((j) => values[j] === FULL) || cutsOff(values, grid, i)
          : [...grid.row(i), ...grid.column(i)].some(
              (j) => j !== i && values[j] === CLEAR && printed[j] === printed[i],
            ),
    );
  }),

  heyawake: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const regions = must(view.regions);
    const rooms = Object.entries(must(view.tags)).map(([i, tag]) => ({
      total: Number(tag),
      cells: grid.list.filter((j) => regions[j] === regions[Number(i)]),
    }));
    // The shortest runs that reach into three rooms. If none of these is all clear, no longer one is either.
    const runs = grid.list.flatMap((i) =>
      [grid.look(i, 1, 0), grid.look(i, 0, 1)].flatMap((ahead) => {
        const line = [i, ...ahead];
        const end = line.findIndex((_, n) => new Set(line.slice(0, n + 1).map((j) => regions[j])).size === 3);
        return end < 0 ? [] : [line.slice(0, end + 1)];
      }),
    );
    const roomAt = grid.list.map((i) => rooms.find(({ cells }) => cells.includes(i)));
    const runsAt = grid.list.map((i) => runs.filter((run) => run.includes(i)));
    const broken = (values: Values, i: number): boolean => {
      const room = roomAt[i];
      if (room && !canHold(values, room.cells, room.total)) return true;
      return values[i] === FULL
        ? grid.sides(i).some((j) => values[j] === FULL) || cutsOff(values, grid, i)
        : must(runsAt[i]).some((run) => run.every((j) => values[j] === CLEAR));
    };
    // Guess next to what is already known. That is where a wrong guess is found out soonest.
    const first = (values: Values, i: number): number => 4 - howMany(values, grid.sides(i), null);
    const domains = grid.list.map(() => [CLEAR, FULL]);
    isOnlySolution(solutionsOf(domains, { broken, first }), answer);
  }),

  akari: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const blocks = must(view.blocks);
    const isWall = (i: number): boolean => blocks[i] !== undefined;
    const seenFrom = grid.list.map((i) =>
      STRAIGHT.flatMap(([dx, dy]) => {
        const line = grid.look(i, dx, dy);
        const wall = line.findIndex(isWall);
        return wall < 0 ? line : line.slice(0, wall);
      }),
    );
    const numbered = grid.list.filter((i) => isWall(i) && blocks[i] !== '');
    const staysDark = (values: Values, i: number): boolean =>
      [i, ...must(seenFrom[i])].every((j) => values[j] === CLEAR);
    hasOnlyAnswer(
      answer,
      (i) => !isWall(i),
      (values, i) => {
        if (isWall(i)) return false;
        const seen = must(seenFrom[i]);
        if (values[i] === FULL && seen.some((j) => values[j] === FULL)) return true;
        if (values[i] === CLEAR && [i, ...seen].some((j) => staysDark(values, j))) return true;
        return numbered.some((wall) => {
          const beside = grid.sides(wall).filter((j) => !isWall(j));
          return beside.includes(i) && !canHold(values, beside, Number(blocks[wall]));
        });
      },
    );
  }),

  'star-battle': on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const regions = must(view.regions);
    const groupsAt = grid.list.map((i) => [
      grid.row(i),
      grid.column(i),
      grid.list.filter((j) => regions[j] === regions[i]),
    ]);
    hasOnlyAnswer(
      answer,
      () => true,
      (values, i) =>
        must(groupsAt[i]).some((group) => !canHold(values, group, 1)) ||
        (values[i] === FULL && grid.around(i).some((j) => values[j] === FULL)),
    );
  }),

  minesweeper: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const given = must(view.given);
    const isOpen = (i: number): boolean => given[i] !== null;
    hasOnlyAnswer(
      answer,
      (i) => !isOpen(i),
      (values, i) =>
        [i, ...grid.around(i)].some((j) => isOpen(j) && !canHold(values, grid.around(j), Number(given[j]))),
    );
  }),

  binary: on('marks', ({ view, answer }) => {
    const grid = squaresOf(view);
    const [rows, columns] = [
      range(view.height).map((y) => grid.row(y * view.width)),
      range(view.width).map((x) => grid.column(x)),
    ];
    const isBad = (values: Values, line: readonly number[], others: readonly (readonly number[])[]) => {
      const text = line.map((j) => values[j] ?? '?').join('');
      if (/111|222/.test(text) || !canHold(values, line, line.length / 2)) return true;
      const isFull = !text.includes('?');
      return isFull && others.some((other) => other.map((j) => values[j] ?? '?').join('') === text);
    };
    const broken = (values: Values, i: number): boolean =>
      [rows, columns].some((lines) =>
        lines.some(
          (line) =>
            line.includes(i) &&
            isBad(
              values,
              line,
              lines.filter((other) => other !== line),
            ),
        ),
      );
    // A printed 0 is stored as 1 and a printed 1 as 2, like "no" and "yes" in every other puzzle here.
    const domains = must(view.given).map((digit) => (digit === null ? [CLEAR, FULL] : [Number(digit) + 1]));
    isOnlySolution(solutionsOf(domains, { broken }), answer);
  }),

  shikaku: on('areas', ({ view: { width, height, given }, answer }) => {
    const solutions: number[][] = [];
    const owner = given.map((): number | null => null);
    const cover = (count: number): void => {
      if (solutions.length > 1) return;
      const first = owner.indexOf(null); // always the top left corner of the rectangle that covers it
      if (first < 0) {
        solutions.push(owner.map((id) => must(id)));
        return;
      }
      for (const w of range(width - (first % width)).map((n) => n + 1)) {
        for (const h of range(height - Math.floor(first / width)).map((n) => n + 1)) {
          const cells = range(w * h).map((n) => first + (n % w) + Math.floor(n / w) * width);
          const [number, ...more] = cells.flatMap((i) => given[i] ?? []);
          const isFree = cells.every((i) => owner[i] === null);
          if (!isFree || more.length > 0 || Number(number) !== w * h) continue;
          for (const i of cells) owner[i] = count;
          cover(count + 1);
          for (const i of cells) owner[i] = null;
        }
      }
    };
    cover(1);
    // It does not matter which rectangle is called number 1, so count both answers in order of appearance.
    const inOrder = (ids: readonly number[]): number[] => {
      const seen = [...new Set(ids)];
      return ids.map((id) => seen.indexOf(id) + 1);
    };
    isOnlySolution(solutions.map(inOrder), inOrder(answer));
  }),

  dominosa: on('lines', ({ view: { links, nodes }, answer }) => {
    const digitAt = (node: number): number => {
      const dot = must(nodes[node]);
      return dot.look === 'number' ? Number(dot.text) : assert.fail('every dot is a number');
    };
    /** Every place where a domino could lie, by the two numbers on it. */
    const places = new Map<string, number[]>();
    links.forEach(([a, b], link) => {
      const [low, high] = [Math.min(digitAt(a), digitAt(b)), Math.max(digitAt(a), digitAt(b))];
      places.set(`${low}-${high}`, [...(places.get(`${low}-${high}`) ?? []), link]);
    });
    const digits = new Set(range(nodes.length).map(digitAt)).size;
    assert.equal(places.size, (digits * (digits + 1)) / 2, 'every domino of the set can be placed');
    assert.equal(nodes.length, digits * (digits + 1), 'the numbers fill the box exactly');

    const solutions: number[][] = [];
    const used = new Set<number>();
    const chosen = new Set<number>();
    // Always place the domino with the fewest places left. Every domino once and no square twice fills the box.
    const place = (left: readonly string[]): void => {
      if (solutions.length > 1) return;
      const [best] = left
        .map((domino) => ({
          domino,
          free: must(places.get(domino)).filter((link) => !must(links[link]).some((node) => used.has(node))),
        }))
        .toSorted((a, b) => a.free.length - b.free.length);
      if (!best) {
        solutions.push(links.map((_, link) => (chosen.has(link) ? 1 : 0)));
        return;
      }
      for (const link of best.free) {
        for (const node of must(links[link])) used.add(node);
        chosen.add(link);
        place(left.filter((domino) => domino !== best.domino));
        chosen.delete(link);
        for (const node of must(links[link])) used.delete(node);
      }
    };
    place([...places.keys()]);
    isOnlySolution(solutions, answer.links);
  }),
});
