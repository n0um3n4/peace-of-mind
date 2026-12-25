import { type Cell, type KeyedBy, at } from '../../core/address.ts';
import { type Grid, createGrid, groupsOf } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { NO, UNSURE, YES, bitsAt } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { allJoined, countRule, exactly } from '../../logic/rules.ts';
import { type BoardRule, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { shadeOrClear, toMark } from './shared.ts';

type Pool = readonly [Cell, Cell, Cell, Cell];

/** Start with all sea and raise land inside each 2x2 pool until no pool is left. */
function raiseIslands(grid: Grid, rng: Rng, pools: readonly Pool[], largest: number): Cell[][] | null {
  const sea = new Set(grid.cells);
  const isLand = (cell: Cell): boolean => !sea.has(cell);
  for (let tries = 0; tries < grid.size * 8; tries++) {
    const left = pools.filter((pool) => pool.every((cell) => sea.has(cell)));
    if (left.length === 0) return groupsOf(grid, isLand);
    const cell = rng.pick(rng.pick(left));
    sea.delete(cell);
    const island = groupsOf(grid, isLand).find((group) => group.includes(cell)) ?? [];
    const seaJoined = groupsOf(grid, (other) => sea.has(other)).length === 1;
    if (island.length > largest || !seaJoined) sea.add(cell);
  }
  return null;
}

const NOBODY = -1;
const UNREACHED = -1;

/** Each island holds one number, is exactly that big, and every bit of land belongs to one. */
function islandRule(grid: Grid, sizes: ReadonlyMap<Cell, number>): BoardRule<Cell> {
  const owner: Int32Array & KeyedBy<Cell> = new Int32Array(grid.size);
  const distance: Int32Array & KeyedBy<Cell> = new Int32Array(grid.size);
  return {
    whole: true,
    text: 'an island would end up the wrong size',
    broken(options) {
      // First the land that is certain: walk out from every number.
      owner.fill(NOBODY);
      const islands: { clue: Cell; size: number; land: Cell[] }[] = [];
      for (const [clue, size] of sizes) {
        const land = [clue];
        owner[clue] = clue;
        for (const cell of land) {
          for (const next of at(grid.sides, cell)) {
            if (bitsAt(options, next) !== NO || owner[next] === clue) continue;
            if (owner[next] !== NOBODY || sizes.has(next)) return 'two numbered islands would touch';
            owner[next] = clue;
            land.push(next);
          }
        }
        if (land.length > size) return `the island at ${grid.name(clue)} would grow past ${size}`;
        islands.push({ clue, size, land });
      }
      // Then the land that is possible: how far could each island still grow without touching another?
      const reached = new Set<Cell>();
      for (const { clue, size, land } of islands) {
        distance.fill(UNREACHED);
        for (const cell of land) distance[cell] = 0;
        const possible = [...land];
        for (const cell of possible) {
          reached.add(cell);
          const steps = at(distance, cell);
          if (steps >= size - land.length) continue;
          for (const next of at(grid.sides, cell)) {
            if (distance[next] !== UNREACHED || (bitsAt(options, next) & NO) === 0) continue;
            if (at(grid.sides, next).some((other) => owner[other] !== NOBODY && owner[other] !== clue))
              continue;
            distance[next] = steps + 1;
            possible.push(next);
          }
        }
        if (possible.length < size)
          return `the island at ${grid.name(clue)} would have no room to reach ${size}`;
      }
      const lost = grid.cells.find((cell) => bitsAt(options, cell) === NO && !reached.has(cell));
      return lost === undefined
        ? false
        : `${grid.name(lost)} would be land that no numbered island can reach`;
    },
  };
}

export default definePuzzle({
  board: 'marks',
  levels: {
    easy: { size: 5, largest: 4, chain: 4 },
    medium: { size: 7, largest: 6, chain: 12 },
    hard: { size: 9, largest: 8, chain: Infinity },
  },
  rules: [
    'Shade the sea. Each number is part of a clear island with exactly that many squares.',
    'Every island has one number, and islands never share a side.',
    'All the sea is joined together.',
    'The sea never covers a whole 2×2 block.',
  ],
  made: 'The grid starts as open sea. Land is raised inside each 2×2 pool until none is left, always keeping the sea in one piece. The islands are measured to get the numbers, and a solver has to recover the same map.',
  generate(rng, { size, largest, chain }) {
    const grid = createGrid(size);
    const pools = grid.cells
      .map((cell) => [grid.xOf(cell), grid.yOf(cell)] as const)
      .filter(([x, y]) => x < size - 1 && y < size - 1)
      .map(([x, y]): Pool => [
        grid.cellAt(x, y),
        grid.cellAt(x + 1, y),
        grid.cellAt(x, y + 1),
        grid.cellAt(x + 1, y + 1),
      ]);
    const poolRules = pools.map((pool) =>
      countRule(pool, { max: 3 }, `the sea cannot fill the 2×2 block at ${grid.name(pool[0])}`),
    );
    return retry(() => {
      const islands = raiseIslands(grid, rng, pools, largest);
      if (!islands) return null;
      const sizes = new Map(islands.map((island) => [rng.pick(island), island.length]));
      const land = islands.flat().length;
      const solver = createSolver(grid.cells, [
        ...poolRules,
        exactly(grid.size - land, grid.cells, `the numbers add up to ${land} squares of land`),
        islandRule(grid, sizes),
        allJoined(grid.sides, grid.cells, YES, 'the sea would be cut in two'),
      ]);
      const start = grid.cells.map((cell) => (sizes.has(cell) ? NO : UNSURE));
      const verdict = solver.solve(start, { chain });
      if (verdict.status !== 'solved') return null;
      return deduced(verdict, {
        view: {
          width: size,
          height: size,
          mark: 'shade',
          given: grid.cells.map((cell) => sizes.get(cell)?.toString() ?? null),
        },
        answer: grid.cells.map((cell) => (sizes.has(cell) ? null : toMark(at(verdict.answer, cell)))),
        steps: explain(verdict, shadeOrClear(grid)),
      });
    });
  },
});
