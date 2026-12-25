import { type Cell, range } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import {
  type Slid,
  gapIn,
  movableFrom,
  shortestSlide,
  slideMachine,
  slideTile,
  solvedTiles,
} from '../../machines/slide.ts';
import type { SlideContent } from '../../machines/content.ts';
import { type Fair, playable } from '../fair.ts';

export interface SlideSettings {
  readonly size: number;
  /** How many random moves mix the tiles up. */
  readonly moves: number;
  /** Throw away boards that take fewer moves than this. Only known for 3x3. */
  readonly least?: number;
}

/**
 * Mixes the tiles up with random moves from the solved board. Dealing them out at random would be wrong: exactly
 * half of all arrangements can never be solved.
 */
export function scramble(
  rng: Rng,
  { size, moves, least = 0 }: SlideSettings,
  look: Pick<SlideContent['view'], 'picture' | 'numbers'> = {},
): Fair<SlideContent> {
  const grid = createGrid(size);
  const solved = solvedTiles(grid);
  return retry(() => {
    const { tiles, trail } = range(moves).reduce<Slid>(
      (slid) => {
        const cameFrom: Cell | undefined = slid.trail.at(-2);
        const next = rng.pick(movableFrom(grid, slid.tiles).filter((cell) => cell !== cameFrom));
        return slideTile(grid, slid, next);
      },
      { tiles: solved, trail: [gapIn(grid, solved)] },
    );
    const best = size === 3 ? shortestSlide(grid, tiles).length : null;
    if (tiles.every((tile, i) => tile === solved[i]) || (best !== null && best < least)) return null;
    const content = { view: { size, tiles, trail, best, ...look } };
    return playable(slideMachine(content), content);
  });
}
