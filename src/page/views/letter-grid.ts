// Letters in a grid with trails drawn behind them: for the word search and the word maze.
import { type Cell, type Table, at } from '../../core/address.ts';
import type { Grid } from '../../core/grid.ts';
import { svgEl } from '../dom.ts';
import { type SquareOptions, type Squares, createSquares } from './squares.ts';

export interface Trail {
  readonly cells: readonly Cell[];
  readonly className: string;
}

/** What the player hears about a square, and what else it looks like. */
type Extra = { readonly className?: string; readonly label?: string };

export function createLetterGrid(
  letters: Table<Cell, string>,
  options: Omit<SquareOptions, 'look' | 'overlay' | 'className'> & { readonly look?: (cell: Cell) => Extra },
): Squares & { readonly drawTrails: (trails: readonly Trail[]) => void } {
  const { grid } = options;
  const layer = svgEl('g');
  const squares = createSquares({
    ...options,
    className: 'trace',
    overlay: svgEl(
      'svg',
      { class: 'overlay', viewBox: `0 0 ${grid.width} ${grid.height}`, 'aria-hidden': 'true' },
      layer,
    ),
    look(cell) {
      const { className = '', label = '' } = options.look?.(cell) ?? {};
      return {
        markup: at(letters, cell),
        className: `letter ${className}`,
        label: [at(letters, cell), label].filter(Boolean).join(', '),
      };
    },
  });
  return {
    ...squares,
    drawTrails: (trails) =>
      layer.replaceChildren(
        ...trails.map(({ cells, className }) =>
          svgEl('path', { class: `trail ${className}`, d: pathThrough(grid, cells) }),
        ),
      ),
  };
}

const pathThrough = (grid: Grid, cells: readonly Cell[]): string => {
  const spots = cells.map((cell) => `${grid.xOf(cell) + 0.5} ${grid.yOf(cell) + 0.5}`);
  // A path of length zero would not be drawn at all, not even its round ends.
  return `M${spots.join('L')}${cells.length === 1 ? 'h.001' : ''}`;
};
