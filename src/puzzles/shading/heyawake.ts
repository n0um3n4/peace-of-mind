import {
  type Address,
  type Cell,
  type Table,
  at,
  createAddresses,
  lastOf,
  range,
} from '../../core/address.ts';
import { type Grid, createGrid, ownerOf, touchingPairs } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { repair, strip } from '../../logic/craft.ts';
import { NO, type Options, UNSURE, YES, bitsAt } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { allJoined, countRule, exactly, notBoth } from '../../logic/rules.ts';
import { type Rule, type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure, shadeOrClear, toMark } from './shared.ts';

type Room = Address<'room'>;
type Rooms = Table<Room, readonly Cell[]>;

/** Tile the grid with random small rectangles, filling the first free square each time. */
function randomRooms(grid: Grid, rng: Rng): Rooms {
  const taken = new Set<Cell>();
  const rooms: Cell[][] = [];
  for (const cell of grid.cells) {
    if (taken.has(cell)) continue;
    const [x, y] = [grid.xOf(cell), grid.yOf(cell)];
    let width = rng.between(1, 3);
    let height = rng.between(1, 3);
    if (width * height === 1) width = 2;
    const isFree = (dx: number): boolean => x + dx < grid.width && !taken.has(grid.cellAt(x + dx, y));
    while (width > 1 && !range(width).every(isFree)) width--;
    height = Math.min(height, grid.height - y);
    const room = range(height).flatMap((dy) => range(width).map((dx) => grid.cellAt(x + dx, y + dy)));
    for (const square of room) taken.add(square);
    rooms.push(room);
  }
  return rooms;
}

/** The shortest straight runs that touch three rooms. Each must contain a shaded square. */
function runsThroughThreeRooms(grid: Grid, roomOf: Table<Cell, number>): (readonly Cell[])[] {
  const entersRoom = (line: readonly Cell[], i: number): boolean =>
    i > 0 && i < line.length && at(roomOf, at(line, i)) !== at(roomOf, at(line, i - 1));
  return [...grid.rows, ...grid.columns].flatMap((line) => {
    const borders = range(line.length).filter((i) => entersRoom(line, i));
    // From the last square before one border to the first square after the next.
    return borders.slice(1).map((next, i) => line.slice(at(borders, i) - 1, next + 1));
  });
}

export default definePuzzle({
  board: 'marks',
  levels: {
    easy: { size: 6, chain: 3, keep: 1 },
    medium: { size: 8, chain: 12, keep: 0.8 },
    hard: { size: 10, chain: Infinity, keep: 0 },
  },
  rules: [
    'Shade some squares. A number says how many squares of its room are shaded.',
    'Shaded squares never share a side.',
    'All the clear squares stay joined together.',
    'A straight run of clear squares may not pass through three rooms.',
  ],
  made: 'Rooms are drawn at random, then the solving engine runs in reverse to shade them legally. If the room numbers leave some squares open, only the unclear part is redrawn, and that repeats until one answer is left.',
  generate(rng, { size, chain, keep }) {
    const grid = createGrid(size);
    const start = allUnsure(grid.cells);
    return retry(() => {
      const rooms = randomRooms(grid, rng);
      const everyRoom = createAddresses<Room>(rooms.length);
      const roomOf = ownerOf(grid.cells, rooms);
      const base: Rule<Cell>[] = [
        ...touchingPairs(grid).map(([a, b]) => notBoth(a, b, 'shaded squares cannot share a side')),
        ...runsThroughThreeRooms(grid, roomOf).map((run) => {
          const [from, to] = [grid.name(at(run, 0)), grid.name(lastOf(run))];
          return countRule(
            run,
            { min: 1 },
            `the run from ${from} to ${to} would stay clear through three rooms`,
          );
        }),
        allJoined(grid.sides, grid.cells, NO, 'the clear squares would be cut apart'),
      ];
      const builder = createSolver(grid.cells, base);
      const shadeFrom = (from: Table<Cell, number>): Options<Cell> | null =>
        builder.build(from, rng, { prefer: () => (rng.chance(0.85) ? YES : NO), budget: grid.size * 3 });
      const shadedIn = (room: Room, shading: Options<Cell>): number =>
        at(rooms, room).filter((cell) => bitsAt(shading, cell) === YES).length;
      const nameOf = (room: Room): string => grid.name(at(at(rooms, room), 0));
      const solverFor = (shading: Options<Cell>, numbered: Iterable<Room>): Solver<Cell> =>
        createSolver(grid.cells, [
          ...base,
          ...Array.from(numbered, (room) => {
            const count = shadedIn(room, shading);
            return exactly(count, at(rooms, room), `the room at ${nameOf(room)} has exactly ${count} shaded`);
          }),
        ]);
      const first = shadeFrom(start);
      if (!first) return null;
      const settled = repair(first, {
        tries: 40,
        prove: (shading) => solverFor(shading, everyRoom).solve(start, { chain }),
        change(shading, verdict) {
          if (verdict.status === 'impossible') return null;
          const unclear = new Set(verdict.unclear);
          const keeps = (cell: Cell): boolean => !unclear.has(cell) && rng.chance(0.9);
          return shadeFrom(grid.cells.map((cell) => (keeps(cell) ? bitsAt(shading, cell) : UNSURE)));
        },
      });
      if (!settled) return null;
      const shading = settled.candidate;
      const least = Math.ceil(rooms.length * keep);
      const proven = strip(everyRoom, rng, (left) => solverFor(shading, left).solve(start, { chain }), least);
      if (!proven) return null;
      const { clues: numbered, proof } = proven;
      return deduced(proof, {
        view: {
          width: size,
          height: size,
          mark: 'shade',
          regions: roomOf,
          tags: Object.fromEntries(
            Array.from(numbered, (room) => [at(at(rooms, room), 0), String(shadedIn(room, shading))]),
          ),
        },
        answer: proof.answer.map(toMark),
        steps: explain(proof, shadeOrClear(grid)),
      });
    });
  },
});
