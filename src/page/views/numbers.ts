// Squares that take a number, typed on the keyboard or on the keys below the board.
import { type Cell, at, range } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { bitOf } from '../../logic/options.ts';
import {
  type NumberBanks,
  eraseNumber,
  isOpenNumber,
  numbersMachine,
  takesNotes,
  typeDigit,
} from '../../machines/numbers.ts';
import type { Put } from '../../machines/sheet.ts';
import { defineBoard, marksIn } from '../board.ts';
import { button, el, fitCells } from '../dom.ts';
import { drawOverlay } from './overlay.ts';
import { type SquareLook, createSquares } from './squares.ts';

export default defineBoard(numbersMachine, (root, content, desk) => {
  const { view, answer } = content;
  const { max } = view;
  const grid = createGrid(view.width, view.height);
  const hasNotes = takesNotes(max);
  const isOpen = (cell: Cell): boolean => isOpenNumber(content, cell);
  let sheet = desk.state();
  let isNote = false;
  /** Has the cursor just arrived? Then the first digit begins a new number. */
  let isFresh = true;

  const numberIn = (cell: Cell): number | null => (isOpen(cell) ? at(sheet.number, cell) : at(answer, cell));
  const notesIn = (cell: Cell): number[] =>
    range(max)
      .map((n) => n + 1)
      .filter((n) => (at(sheet.note, cell) & bitOf(n)) !== 0);

  function look(cell: Cell): SquareLook {
    const run = view.runs?.[cell];
    if (run) {
      const { across, down } = run;
      const sum = (name: string, total: number | undefined): string =>
        total === undefined ? '' : `<i class="${name}">${total}</i>`;
      const words = [across && `${across} across`, down && `${down} down`].filter(Boolean).join(', ');
      return {
        markup: `<span class="runs">${sum('across', across)}${sum('down', down)}</span>`,
        className: words ? 'block run' : 'block',
        label: words || 'block',
      };
    }
    if (view.hidden?.includes(cell)) return { className: 'outside', label: 'not used' };
    const label = view.labels?.[cell];
    if (label !== undefined) return { markup: `<b>${label}</b>`, className: 'label', label };

    const value = numberIn(cell);
    // Light up every copy of the number under the cursor: the eye finds the gaps by itself.
    const cursor = squares.cursor();
    const isSame = value !== null && hasNotes && cell !== cursor && value === numberIn(cursor);
    const classes = [
      isOpen(cell) ? 'free' : 'fixed',
      view.tint && `tint-${(view.regions?.[cell] ?? 0) % 6}`,
      isSame && 'same',
    ];
    const className = classes.filter(Boolean).join(' ');
    if (value !== null) {
      return { markup: `<b>${value}</b>`, className, label: `${value}${isOpen(cell) ? '' : ', given'}` };
    }
    const notes = notesIn(cell);
    if (notes.length === 0) return { className };
    const penciled = range(max).map((n) => `<i>${notes.includes(n + 1) ? n + 1 : ''}</i>`);
    return {
      markup: `<span class="notes" style="--across:${max > 4 ? 3 : 2}">${penciled.join('')}</span>`,
      className,
      label: `notes ${notes.join(' ')}`,
    };
  }

  /** Does something to the number under the cursor, if it is not a printed one. */
  const change = (programFor: (cell: Cell) => readonly Put<NumberBanks>[]): void => {
    const cell = squares.cursor();
    if (isOpen(cell)) desk.play(programFor(cell));
  };
  const type = (digit: number): void => {
    change((cell) => typeDigit(sheet, cell, digit, { max, isNote, isFresh }));
    isFresh = false;
  };
  const erase = (): void => change((cell) => eraseNumber(sheet, cell, max));
  const toggleNotes = (): void => {
    isNote = !isNote;
    noteButton.ariaPressed = String(isNote);
  };

  const squares = createSquares({
    grid,
    className: [view.gaps && 'gaps', view.hidden && 'sparse'].filter(Boolean).join(' '),
    overlay: drawOverlay(view, grid),
    tags: view.tags,
    start: grid.cells.find(isOpen),
    signal: desk.signal,
    look,
    press: () => undefined, // choosing a square is all that a press does
    key(key) {
      if (/^\d$/.test(key)) type(Number(key));
      else if (key === 'Backspace' || key === 'Delete') erase();
      else if (key.toLowerCase() === 'n' && hasNotes) toggleNotes();
      else return false;
      return true;
    },
    moved() {
      isFresh = true;
    },
  });

  const digits = hasNotes ? range(max).map((n) => n + 1) : [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
  const keys = digits.map((n) => button(String(n), () => type(n), { class: 'key', 'data-digit': n }));
  const noteButton = button('Notes', toggleNotes, {
    class: 'key wide',
    'aria-pressed': 'false',
    title: 'Pencil in small numbers (N)',
  });
  const how = hasNotes
    ? 'Choose a square and type a number. Press N to switch notes on or off.'
    : `Choose a square and type a number from 1 to ${max}.`;
  root.append(
    el('div', { class: 'grid-board' }, squares.element),
    el('div', { class: 'pad' }, keys, button('Erase', erase, { class: 'key wide' }), hasNotes && noteButton),
    el('p', { class: 'how' }, how),
  );
  fitCells(root, squares.element, { columns: view.width + 0.2, signal: desk.signal });

  return {
    show(state, marks) {
      sheet = state;
      squares.draw(marksIn(marks, 'number'));
    },
    goTo({ at: cell }) {
      squares.select(cell);
      isFresh = true;
    },
  };
});
