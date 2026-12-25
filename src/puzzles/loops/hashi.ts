import { type Cell, at } from '../../core/address.ts';
import { type Direction, type Grid, SIDES } from '../../core/grid.ts';
import type { Rng } from '../../core/random.ts';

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
export const sightLines = (grid: Grid, islands: readonly Cell[]): Sight[] =>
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
export function growIslands(
  grid: Grid,
  rng: Rng,
  goal: number,
): { islands: Cell[]; bridges: Map<string, number> } | null {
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
