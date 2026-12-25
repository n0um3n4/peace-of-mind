// Rows and columns that slide round and round.
import { at, range } from '../core/address.ts';
import { oneOf, shapeOf, wholeNumber } from '../core/parse.ts';
import { count } from '../core/text.ts';
import type { LoopoverContent, Shift } from './content.ts';
import { type Journey, journeyMoves } from './journey.ts';
import { type Machine, done } from './machine.ts';
import { routeGoal } from './route.ts';

export interface Shifted {
  readonly tiles: readonly number[];
  /** Every slide since the board was solved. Undoing them one by one always leads home. */
  readonly history: readonly Shift[];
}

const WORDS = { row: { 1: 'right', [-1]: 'left' }, column: { 1: 'down', [-1]: 'up' } } as const;
export const sayShift = ({ line, index, by }: Shift): string =>
  `Slide ${line} ${index + 1} ${WORDS[line][by]}`;

const opposite = ({ line, index, by }: Shift): Shift => ({ line, index, by: by === 1 ? -1 : 1 });
const isSameShift = (a: Shift, b: Shift): boolean =>
  a.line === b.line && a.index === b.index && a.by === b.by;

/** Slide one row or column by one. What falls off one edge comes back in at the opposite edge. */
export function shiftTiles(tiles: readonly number[], size: number, { line, index, by }: Shift): number[] {
  const cellAt = (i: number): number => (line === 'row' ? index * size + i : i * size + index);
  const cameFrom = new Map(range(size).map((i) => [cellAt((i + by + size) % size), cellAt(i)]));
  return tiles.map((_, cell) => at(tiles, cameFrom.get(cell) ?? cell));
}

export function loopoverMachine({ view }: LoopoverContent): Machine<Journey<Shifted, Shift>, Shift, never> {
  const { size, best } = view;
  return {
    ...journeyMoves<Shifted, Shift>({
      start: { tiles: view.tiles, history: view.scramble },
      take({ tiles, history }, shift) {
        const last = history.at(-1);
        const isUndone = last !== undefined && isSameShift(last, opposite(shift));
        return done({
          tiles: shiftTiles(tiles, size, shift),
          history: isUndone ? history.slice(0, -1) : [...history, shift],
        });
      },
      parse: shapeOf<Shift>({
        line: oneOf(['row', 'column']),
        index: wholeNumber(0, size - 1),
        by: oneOf([1, -1]),
      }),
    }),
    ...routeGoal<Shifted, Shift>({
      isDone: ({ tiles }) => tiles.every((tile, i) => tile === i),
      route: ({ history }) => history.toReversed().map(opposite),
      say: (shift) => `${sayShift(shift)}. This undoes the last slide that is still in the way.`,
      summary: (moves) => `It took ${count(moves, 'slide')}. The scramble used ${best}.`,
    }),
  };
}
