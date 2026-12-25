// A grid of squares with a cursor.
//
// This part draws the squares, moves the cursor and follows the pointer. What a square looks like, and what a press
// or a key means, is up to the board that uses it.
import { type Cell, at } from '../../core/address.ts';
import type { Grid } from '../../core/grid.ts';
import type { Markup } from '../../machines/content.ts';
import type { Marked } from '../board.ts';
import { arrowIn, el, fromMarkup, isShortcut, placeName } from '../dom.ts';

export interface SquareLook {
  readonly markup?: Markup;
  readonly className?: string;
  /** What a screen reader says after the place. */
  readonly label?: string;
}

export interface SquareOptions {
  readonly grid: Grid;
  readonly className?: string;
  /** Lines and signs that go on top of the squares. */
  readonly overlay?: Node;
  /** Small texts in the corners of some squares. */
  readonly tags?: Readonly<Record<number, string>> | undefined;
  /** Where the cursor is at first. */
  readonly start?: Cell | undefined;
  readonly signal: AbortSignal;
  readonly look: (cell: Cell) => SquareLook;
  /** A stroke goes from pressing down, over any number of squares, to letting go. It is one move, so one Undo. */
  readonly press: (cell: Cell, isSecondButton: boolean) => void;
  readonly drag?: (cell: Cell) => void;
  readonly release?: () => void;
  /** Says whether the key meant anything. */
  readonly key?: (key: string, cell: Cell) => boolean;
  readonly moved?: (cell: Cell) => void;
}
export interface Squares {
  readonly element: HTMLElement;
  readonly cursor: () => Cell;
  readonly select: (cell: Cell) => void;
  /** Draw all squares again, with other marks if there are any. */
  readonly draw: (marks?: Marked<Cell>) => void;
}

export function createSquares(options: SquareOptions): Squares {
  const { grid, className = '', overlay, tags, signal, look, press, drag, release, key, moved } = options;
  const buttons = grid.cells.map((cell) =>
    el('button', { type: 'button', class: 'cell', 'data-cell': cell, tabindex: -1 }),
  );
  const cellOf = new Map<Element, Cell>(grid.cells.map((cell) => [at(buttons, cell), cell]));
  const element = el(
    'div',
    { class: `cells ${className}`, style: `--columns:${grid.width}` },
    buttons,
    overlay,
  );
  const drawn = grid.cells.map(() => ''); // the markup on each square, so that only changes are written

  let cursor = options.start ?? at(grid.cells, 0);
  let marks: Marked<Cell> = { wrong: new Set(), hinted: null };

  function draw(next = marks): void {
    marks = next;
    for (const cell of grid.cells) {
      const square = at(buttons, cell);
      const { markup: inside = '', className: own = '', label = '' } = look(cell);
      const tag = tags?.[cell];
      const markup = tag === undefined ? inside : `<small>${tag}</small>${inside}`;
      const classes = ['cell', own, cell === cursor && 'cursor', marks.wrong.has(cell) && 'wrong'];
      square.className = [...classes, cell === marks.hinted && 'hinted'].filter(Boolean).join(' ');
      if (drawn[cell] !== markup) square.replaceChildren(fromMarkup(markup));
      drawn[cell] = markup;
      square.ariaLabel = `${placeName(grid, cell)}: ${label || 'empty'}${tag === undefined ? '' : `, marked ${tag}`}`;
      square.tabIndex = cell === cursor ? 0 : -1;
    }
  }
  function select(cell: Cell): void {
    const isNew = cell !== cursor;
    cursor = cell;
    if (isNew) moved?.(cell);
    draw();
  }
  const focus = (): void => at(buttons, cursor).focus({ preventScroll: true });

  // On a touch screen all events of a stroke go to the square where it began, so look up what is under the finger.
  const cellUnder = ({ clientX, clientY }: PointerEvent): Cell | undefined => {
    const square = document.elementFromPoint(clientX, clientY)?.closest('.cell');
    return square ? cellOf.get(square) : undefined;
  };
  /** The square that the pointer was on last; undefined while nothing is pressed. */
  let last: Cell | undefined;
  element.addEventListener('pointerdown', (event) => {
    const cell = cellUnder(event);
    if (cell === undefined) return;
    event.preventDefault();
    last = cell;
    select(cell);
    focus();
    press(cell, event.button === 2);
  });
  element.addEventListener('pointermove', (event) => {
    if (last === undefined) return;
    const cell = cellUnder(event);
    if (cell === undefined || cell === last) return;
    last = cell;
    drag?.(cell);
  });
  const letGo = (): void => {
    if (last === undefined) return;
    last = undefined;
    release?.();
  };
  window.addEventListener('pointerup', letGo, { signal });
  window.addEventListener('pointercancel', letGo, { signal });
  element.addEventListener('contextmenu', (event) => event.preventDefault());
  // Enter, the space bar and screen readers arrive as a click without a pointer behind it. Its `detail` is 0.
  element.addEventListener('click', (event) => {
    if (event.detail !== 0) return;
    press(cursor, false);
    release?.();
  });
  element.addEventListener('keydown', (event) => {
    if (isShortcut(event)) return;
    const arrow = arrowIn(event);
    if (arrow) {
      event.preventDefault();
      const [next] = grid.ray(cursor, arrow);
      if (next === undefined) return;
      select(next);
      focus();
    } else if (key?.(event.key, cursor)) event.preventDefault();
  });

  return { element, cursor: () => cursor, select, draw };
}
