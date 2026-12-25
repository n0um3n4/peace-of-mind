// Rows and columns that slide round and round.
import { type Cell, at } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { count } from '../../core/text.ts';
import { loopoverMachine, sayShift } from '../../machines/loopover.ts';
import type { Shift } from '../../machines/content.ts';
import { defineBoard } from '../board.ts';
import { button, el, fitCells } from '../dom.ts';

export default defineBoard(loopoverMachine, (root, { view }, desk) => {
  const { size, best } = view;
  const grid = createGrid(size);
  const tiles = grid.cells.map((cell) => el('div', { class: 'loop-tile', 'data-cell': cell }));

  const arrow = (sign: string, shift: Shift): HTMLButtonElement =>
    button(sign, () => slide(shift), {
      class: 'arrow',
      'data-move': `${shift.line} ${shift.index} ${shift.by}`,
      'aria-label': sayShift(shift),
    });
  const arrowRow = (sign: string, by: Shift['by']) => [
    el('span'),
    grid.columns.map((_, index) => arrow(sign, { line: 'column', index, by })),
    el('span'),
  ];
  const board = el(
    'div',
    { class: 'loopover', style: `--columns:${size + 2}` },
    arrowRow('▲', -1),
    grid.rows.map((cells, index) => [
      arrow('◀', { line: 'row', index, by: -1 }),
      cells.map((cell) => at(tiles, cell)),
      arrow('▶', { line: 'row', index, by: 1 }),
    ]),
    arrowRow('▼', 1),
  );
  const status = el('p', { class: 'how', 'aria-live': 'polite' });
  root.append(board, status);
  fitCells(root, board, { columns: size + 2.2, largest: 64, signal: desk.signal });

  function slide(shift: Shift): void {
    desk.play([shift]);
  }

  /** Where the current step of a drag began, and on which square. */
  let drag: { readonly cell: Cell; readonly x: number; readonly y: number } | null = null;
  board.addEventListener('pointerdown', (event) => {
    const cell = grid.cells.find((place) => at(tiles, place) === event.target);
    if (cell === undefined) return;
    event.preventDefault();
    drag = { cell, x: event.clientX, y: event.clientY };
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const { cell, x, y } = drag;
    const [dx, dy] = [event.clientX - x, event.clientY - y];
    const line = Math.abs(dx) > Math.abs(dy) ? 'row' : 'column';
    const far = line === 'row' ? dx : dy;
    if (Math.abs(far) < at(tiles, cell).offsetWidth * 0.7) return;
    slide({ line, index: line === 'row' ? grid.yOf(cell) : grid.xOf(cell), by: far < 0 ? -1 : 1 });
    drag = { cell, x: event.clientX, y: event.clientY };
  });
  const letGo = (): void => {
    drag = null;
  };
  board.addEventListener('pointerup', letGo);
  board.addEventListener('pointercancel', letGo);

  return {
    show({ position, taken }) {
      for (const cell of grid.cells) {
        const [square, tile] = [at(tiles, cell), at(position.tiles, cell)];
        const [row, column] = [Math.floor(tile / size), tile % size];
        square.textContent = String(tile + 1);
        square.style.setProperty('--hue', String(Math.round((row / size) * 300)));
        square.style.setProperty('--light', `${78 - (column / size) * 26}%`);
        square.classList.toggle('home', tile === cell);
      }
      status.textContent = `${count(taken.length, 'slide')} (the scramble used ${best}). Use the arrows around the board, or drag a row or column.`;
    },
  };
});
