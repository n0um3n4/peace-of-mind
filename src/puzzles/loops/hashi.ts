import { type Cell, type Dot, type Link, at, createAddresses } from '../../core/address.ts';
import { type Direction, type Grid, SIDES, createGrid } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { listsWhere } from '../../core/sums.ts';
import { NO, bitsAt, upTo } from '../../logic/options.ts';
import { matchesOne } from '../../logic/rules.ts';
import { type BoardRule, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { lineSteps, toCount } from './shared.ts';

const RIGHT_AND_DOWN: readonly Direction[] = [
  [1, 0],
  [0, 1],
];

/** Two islands with nothing but open sea between them. */
interface Sight {
  readonly a: Cell;
  readonly b: Cell;
  readonly between: readonly Cell[];
}
const sightLines = (grid: Grid, islands: readonly Cell[]): Sight[] =>
  islands
    .toSorted((a, b) => a - b)
    .flatMap((a) =>
      RIGHT_AND_DOWN.flatMap((direction) => {
        const ray = grid.ray(a, direction);
        const stop = ray.findIndex((cell) => islands.includes(cell));
        const b = ray[stop];
        return b === undefined ? [] : [{ a, b, between: ray.slice(0, stop) }];
      }),
    );

const nameOf = (a: Cell, b: Cell): string => `${Math.min(a, b)}-${Math.max(a, b)}`;

/** Grow a map outwards from one island, building each new island at the end of a bridge. */
function growIslands(grid: Grid, rng: Rng, goal: number) {
  const islands = [rng.pick(grid.cells)];
  const underBridge = new Set<Cell>();
  /** How many bridges there are between two islands. */
  const bridges = new Map<string, number>();
  const connect = (a: Cell, b: Cell, between: readonly Cell[]): void => {
    for (const cell of between) underBridge.add(cell);
    bridges.set(nameOf(a, b), rng.between(1, 2));
  };
  const isIsland = (cell: Cell): boolean => islands.includes(cell);
  for (let tries = 0; tries < goal * 40 && islands.length < goal; tries++) {
    const from = rng.pick(islands);
    const ray = grid.ray(from, rng.pick(SIDES));
    const blocked = ray.findIndex((cell) => isIsland(cell) || underBridge.has(cell));
    const open = blocked < 0 ? ray : ray.slice(0, blocked);
    // Neighboring islands leave no room to draw a bridge, so keep them at least one square apart.
    const spots = open
      .map((cell, distance) => ({ cell, distance }))
      .filter(({ cell, distance }) => distance > 0 && !at(grid.sides, cell).some(isIsland));
    if (spots.length === 0) continue;
    const { cell, distance } = rng.pick(spots);
    islands.push(cell);
    connect(from, cell, ray.slice(0, distance));
  }
  if (islands.length < goal) return null;
  // Growth alone gives a tree. A few extra bridges between islands that can see each other add loops.
  for (const { a, b, between } of sightLines(grid, islands)) {
    const isBuilt = bridges.has(nameOf(a, b));
    if (!isBuilt && !between.some((cell) => underBridge.has(cell)) && rng.chance(0.5)) connect(a, b, between);
  }
  return { islands: islands.toSorted((a, b) => a - b), bridges };
}

export default definePuzzle({
  board: 'lines',
  levels: {
    easy: { size: 7, islands: 8, chain: 1 },
    medium: { size: 9, islands: 14, chain: 6 },
    hard: { size: 11, islands: 22, chain: Infinity },
  },
  rules: [
    'Join the islands with bridges. Each number says how many bridges end at that island.',
    'Bridges run straight across or down, and never cross each other or pass over an island.',
    'At most two bridges join the same pair of islands.',
    'When you finish, every island can be reached from every other one.',
  ],
  made: 'The map grows from a single island: each new island is built at the end of a bridge from an old one, so everything is connected from the start. The bridges are counted, erased, and must be recoverable from the counts.',
  generate(rng, { size, islands: goal, chain }) {
    const grid = createGrid(size);
    return retry(() => {
      const map = growIslands(grid, rng, goal);
      if (!map) return null;
      const { islands, bridges } = map;
      const sights = sightLines(grid, islands);
      const links = createAddresses<Link>(sights.length);
      const linksAt = (island: Cell): Link[] =>
        links.filter((link) => at(sights, link).a === island || at(sights, link).b === island);
      const bridgesOn = ({ a, b }: Sight): number => bridges.get(nameOf(a, b)) ?? 0;
      const numberOf = (island: Cell): number =>
        linksAt(island).reduce((sum, link) => sum + bridgesOn(at(sights, link)), 0);

      const crossings = links.flatMap((one) =>
        links
          .slice(one + 1)
          .filter((other) => at(sights, one).between.some((cell) => at(sights, other).between.includes(cell)))
          .map((other) => [one, other]),
      );
      const oneMap: BoardRule<Link> = {
        whole: true,
        text: 'some islands would be cut off from the rest',
        broken(options) {
          const reached = new Set(islands.slice(0, 1));
          // A set visits what is added to it on the way, so this walks over the whole connected part.
          for (const island of reached) {
            for (const link of around.get(island) ?? []) {
              if (bitsAt(options, link) === NO) continue;
              const { a, b } = at(sights, link);
              reached.add(a === island ? b : a);
            }
          }
          return reached.size < islands.length;
        },
      };
      const around = new Map(islands.map((island) => [island, linksAt(island)]));
      const solver = createSolver(links, [
        // The values are 1 for no bridge, 2 for one and 3 for two.
        ...islands.map((island) => {
          const number = numberOf(island);
          const adds = (list: readonly number[]): boolean =>
            list.reduce((sum, value) => sum + value - 1, 0) === number;
          const near = linksAt(island);
          const text = `the island at ${grid.name(island)} needs exactly ${number}`;
          return matchesOne(near, listsWhere(near.length, 3, adds), text);
        }),
        ...crossings.map((pair) =>
          matchesOne(
            pair,
            [
              [1, 1],
              [1, 2],
              [1, 3],
              [2, 1],
              [3, 1],
            ],
            'bridges cannot cross',
          ),
        ),
        oneMap,
      ]);
      const verdict = solver.solve(
        links.map(() => upTo(3)),
        { chain },
      );
      if (verdict.status !== 'solved') return null;
      const dots = createAddresses<Dot>(islands.length);
      const dotOf = (island: Cell): Dot => at(dots, islands.indexOf(island));
      return deduced(verdict, {
        view: {
          width: size,
          height: size,
          look: 'bridge',
          most: 2,
          links: sights.map(({ a, b }) => [dotOf(a), dotOf(b)] as const),
          nodes: islands.map((island) => ({
            x: grid.xOf(island),
            y: grid.yOf(island),
            look: 'island',
            text: String(numberOf(island)),
          })),
        },
        answer: { links: verdict.answer.map(toCount) },
        steps: lineSteps(verdict, (link, value) => {
          const { a, b } = at(sights, link);
          const count = at(['No bridge', 'One bridge', 'Two bridges'], value - 1);
          return `${count} between ${grid.name(a)} and ${grid.name(b)}`;
        }),
      });
    });
  },
});
