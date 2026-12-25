// Squares with two possible answers: shaded or not, a mine or not.
import { type Cell, at } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { NO, YES } from '../../logic/options.ts';
import {
  EMPTY,
  type MarkBanks,
  type MarkValue,
  crossOff,
  isOpenMark,
  marksMachine,
  nextMark,
} from '../../machines/marks.ts';
import type { Put } from '../../machines/sheet.ts';
import type { Mark, MarksContent } from '../../machines/content.ts';
import { defineBoard, marksIn } from '../board.ts';
import { el, fitCells } from '../dom.ts';
import { drawOverlay } from './overlay.ts';
import { type SquareLook, createSquares } from './squares.ts';

type Kind = MarksContent['view']['mark'];
const ICONS: Partial<Record<Kind, string>> = {
  mine: '<svg viewBox="0 0 24 24"><path d="M7.5 21V3.5L18.5 9l-11 5.5"/></svg>',
};
/** What a screen reader says. */
const NAMES: Record<Kind, Record<Mark, string>> = {
  shade: { [NO]: 'clear', [YES]: 'shaded' },
  mine: { [NO]: 'safe', [YES]: 'mine' },
};
const HOW: Record<Kind, string> = {
  shade: 'Press once to shade, again to mark a square as clear. Drag to do several.',
  mine: 'Press once to flag a mine, again to mark a square as safe.',
};

export default defineBoard(marksMachine, (root, content, desk) => {
  const { view } = content;
  const grid = createGrid(view.width, view.height);
  const isOpen = (cell: Cell): boolean => isOpenMark(content, cell);
  let marks = desk.state().mark;

  const printed = (cell: Cell): string => view.given?.[cell] ?? '';
  function look(cell: Cell): SquareLook {
    const value = at(marks, cell);
    const isMarked = value !== EMPTY;
    const classes = [
      !isOpen(cell) && (view.covered ? 'open' : 'fixed'),
      view.covered && isOpen(cell) && 'covered',
      isMarked && (value === NO ? 'no' : view.mark === 'shade' ? 'shaded' : view.mark),
    ];
    const text = printed(cell);
    const icon = isMarked && value === YES ? ICONS[view.mark] : undefined;
    const words = [printed(cell), value !== EMPTY && NAMES[view.mark][value]].filter(Boolean).join(', ');
    return {
      markup: icon ?? (text === '' ? '' : `<b>${text}</b>`),
      className: classes.filter(Boolean).join(' '),
      label: words,
    };
  }

  /** A stroke gives the same mark to every square that was like the first one. */
  let stroke: {
    readonly from: MarkValue;
    readonly to: MarkValue;
    readonly program: readonly Put<MarkBanks>[];
  } | null = null;
  const put = (cell: Cell, value: MarkValue): Put<MarkBanks> => ({ bank: 'mark', at: cell, value });
  const squares = createSquares({
    grid,
    className: view.gaps ? 'gaps' : '',
    overlay: drawOverlay(view, grid),
    tags: view.tags,
    start: grid.cells.find(isOpen),
    signal: desk.signal,
    look,
    press(cell, isSecondButton) {
      if (!isOpen(cell)) return;
      const from = at(marks, cell);
      const to = isSecondButton ? crossOff(from) : nextMark(from);
      stroke = { from, to, program: [put(cell, to)] };
      desk.preview(stroke.program);
    },
    drag(cell) {
      if (!stroke || !isOpen(cell) || at(marks, cell) !== stroke.from) return;
      stroke = { ...stroke, program: [...stroke.program, put(cell, stroke.to)] };
      desk.preview(stroke.program);
    },
    release() {
      if (stroke) desk.play(stroke.program);
      stroke = null;
    },
    key(key, cell) {
      const values = new Map<string, MarkValue>([
        ['Backspace', EMPTY],
        ['Delete', EMPTY],
        ['x', NO],
        ['X', NO],
      ]);
      const value = values.get(key);
      if (value === undefined || !isOpen(cell)) return false;
      desk.play([put(cell, value)]);
      return true;
    },
  });

  root.append(el('div', { class: 'grid-board' }, squares.element), el('p', { class: 'how' }, HOW[view.mark]));
  fitCells(root, squares.element, { columns: view.width + 0.2, signal: desk.signal });

  return {
    show(state, places) {
      marks = state.mark;
      squares.draw(marksIn(places, 'mark'));
    },
    goTo: ({ at: cell }) => squares.select(cell),
  };
});
