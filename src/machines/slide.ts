// Sliding tiles, with numbers or with pieces of a picture. A step is the square whose tile moves into the gap.
import { type Cell, type Table, at } from '../core/address.ts';
import { type Grid, SIDES, createGrid } from '../core/grid.ts';
import { oneOf } from '../core/parse.ts';
import { count } from '../core/text.ts';
import type { SlideContent } from './content.ts';
import { type Journey, journeyMoves } from './journey.ts';
import { type Machine, done, refuse } from './machine.ts';
import { routeGoal } from './route.ts';

/** The number on each square; 0 is the gap. */
export type Tiles = Table<Cell, number>;
export interface Slid {
  readonly tiles: Tiles;
  /** Where the gap has been since the board was solved. Walking it backwards always solves the board. */
  readonly trail: readonly Cell[];
}

export const gapIn = (grid: Grid, tiles: Tiles): Cell => at(grid.cells, tiles.indexOf(0));

export const solvedTiles = ({ size }: Grid): Tiles => Array.from({ length: size }, (_, i) => (i + 1) % size);

/** Move the tile on this square into the gap. Only for squares next to the gap. */
export function slideTile(grid: Grid, { tiles, trail }: Slid, cell: Cell): Slid {
  const gap = gapIn(grid, tiles);
  return {
    tiles: tiles.with(gap, at(tiles, cell)).with(cell, 0),
    // Stepping back along the trail shortens it; anything else makes it longer.
    trail: trail.at(-2) === cell ? trail.slice(0, -1) : [...trail, cell],
  };
}

/** Pressing a tile in line with the gap pushes it and everything in between. */
export function stepsTo(grid: Grid, tiles: Tiles, cell: Cell): readonly Cell[] {
  const gap = gapIn(grid, tiles);
  const line = SIDES.map((direction) => grid.ray(gap, direction)).find((ray) => ray.includes(cell));
  return line ? line.slice(0, line.indexOf(cell) + 1) : [];
}

/** The squares next to the gap: above, below, left, right. */
export function movableFrom(grid: Grid, tiles: Tiles): Cell[] {
  const gap = gapIn(grid, tiles);
  const [up, right, down, left] = SIDES.map((direction) => grid.ray(gap, direction)[0]);
  return [up, down, left, right].filter((cell) => cell !== undefined);
}

/** How far every tile is from home, counting steps. No solution can be shorter than this. */
const distanceHome = (grid: Grid, tiles: Tiles): number =>
  grid.cells.reduce((sum, cell) => {
    const tile = at(tiles, cell);
    if (tile === 0) return sum;
    const home = at(grid.cells, tile - 1);
    return sum + Math.abs(grid.xOf(home) - grid.xOf(cell)) + Math.abs(grid.yOf(home) - grid.yOf(cell));
  }, 0);

/**
 * The shortest solution of a 3x3 board. It tries every solution of length n, then n + 2, and so on, giving up on a
 * line as soon as the distance still to go shows that it cannot finish in time. Quick for 3x3, hopeless for 4x4.
 */
export function shortestSlide(grid: Grid, tiles: Tiles): readonly Cell[] {
  const search = (slid: Slid, cameFrom: Cell | null, left: number): readonly Cell[] | null => {
    const distance = distanceHome(grid, slid.tiles);
    if (distance === 0) return [];
    if (distance > left) return null;
    const gap = gapIn(grid, slid.tiles);
    for (const cell of movableFrom(grid, slid.tiles)) {
      if (cell === cameFrom) continue; // never undo the last move
      const rest = search(slideTile(grid, slid, cell), gap, left - 1);
      if (rest) return [cell, ...rest];
    }
    return null;
  };
  // Every solution of a board has the same odd or even length.
  for (let limit = distanceHome(grid, tiles); ; limit += 2) {
    const route = search({ tiles, trail: [] }, null, limit);
    if (route) return route;
  }
}

export function slideMachine({ view }: SlideContent): Machine<Journey<Slid, Cell>, Cell, never> {
  const grid = createGrid(view.size);
  const home = solvedTiles(grid);
  const isShort = view.size === 3;
  const [tiles, trail] = [view.tiles, view.trail.map((cell) => at(grid.cells, cell))];
  return {
    ...journeyMoves<Slid, Cell>({
      start: { tiles, trail },
      take: (slid, cell) =>
        movableFrom(grid, slid.tiles).includes(cell)
          ? done(slideTile(grid, slid, cell))
          : refuse('That tile is not next to the gap.'),
      parse: oneOf(grid.cells),
    }),
    ...routeGoal<Slid, Cell>({
      isDone: (slid) => slid.tiles.every((tile, cell) => tile === home[cell]),
      route: (slid) => (isShort ? shortestSlide(grid, slid.tiles) : slid.trail.slice(0, -1).toReversed()),
      say: (cell, slid) =>
        isShort
          ? `Move ${at(slid.tiles, cell)}. The shortest way from here started with that.`
          : `Move ${at(slid.tiles, cell)}. This goes back along the way the tiles were mixed up, so it always leads home, though not by the shortest way.`,
      summary: (moves) =>
        `It took ${count(moves, 'move')}${view.best === null ? '' : `; the fewest possible is ${view.best}`}.`,
    }),
  };
}
