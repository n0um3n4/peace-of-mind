// Squares with two possible answers: shaded or not, bulb or not, 0 or 1.
import { type Cell, at } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import { NO, YES } from '../../logic/options.ts';
import {
  EMPTY,
  type MarkBanks,
  type MarkValue,
  crossOff,
  isOpenMark,
  litSquares,
  marksMachine,
  nextMark,
} from '../../machines/marks.ts';
import type { Put } from '../../machines/sheet.ts';
import type { Mark, MarksContent } from '../../machines/content.ts';
import { defineBoard, marksIn } from '../board.ts';
import { type Child, el, fitCells } from '../dom.ts';
import { drawOverlay } from './overlay.ts';
import { type SquareLook, createSquares } from './squares.ts';

type Kind = MarksContent['view']['mark'];
const ICONS: Partial<Record<Kind, string>> = {
  bulb: '<svg viewBox="0 0 24 24"><circle cx="12" cy="10" r="6.5"/><path d="M9.5 18.2h5M10.4 21h3.2"/></svg>',
  mine: '<svg viewBox="0 0 24 24"><path d="M7.5 21V3.5L18.5 9l-11 5.5"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.8 6.2 6.7.7-5 4.5 1.4 6.6-5.9-3.4-5.9 3.4 1.4-6.6-5-4.5 6.7-.7z"/></svg>',
};
/** What a screen reader says. */
const NAMES: Record<Kind, Record<Mark, string>> = {
  shade: { [NO]: 'clear', [YES]: 'shaded' },
  bulb: { [NO]: 'no bulb', [YES]: 'bulb' },
  mine: { [NO]: 'safe', [YES]: 'mine' },
  star: { [NO]: 'no star', [YES]: 'star' },
  binary: { [NO]: '0', [YES]: '1' },
};
const HOW: Record<Kind, string> = {
  shade: 'Press once to shade, again to mark a square as clear. Drag to do several.',
  bulb: 'Press once for a bulb, again to mark a square where no bulb can go.',
  mine: 'Press once to flag a mine, again to mark a square as safe.',
  star: 'Press once for a star, again to mark a square where no star can go. Drag to mark several.',
  binary: 'Press to go from empty to 0 to 1, or type the digit.',
};

/** Nonogram numbers beside the rows and above the columns. Those of finished lines are dimmed. */
function createClues(
  grid: Grid,
  { rows, columns }: NonNullable<MarksContent['view']['outside']>,
): {
  readonly around: (cells: HTMLElement) => HTMLElement;
  readonly draw: (isShaded: (cell: Cell) => boolean) => void;
} {
  const runsIn = (line: readonly Cell[], isShaded: (cell: Cell) => boolean): string =>
    line
      .map((cell) => (isShaded(cell) ? '#' : ' '))
      .join('')
      .split(' ')
      .filter(Boolean)
      .map((run) => run.length)
      .join();
  const create = (name: string, lines: readonly (readonly Cell[])[], clues: readonly (readonly number[])[]) =>
    lines.map((line, i) => {
      const clue = at(clues, i);
      const numbers = clue.map((n) => el('span', {}, String(n)));
      const element = el(
        'div',
        { class: 'clue', role: 'img', 'aria-label': `${name} ${i + 1}: ${clue.join(', ')}` },
        numbers,
      );
      return { line, element, wanted: clue.filter((n) => n > 0).join() };
    });
  const beside = create('Row', grid.rows, rows);
  const above = create('Column', grid.columns, columns);
  const box = (className: string, clues: typeof beside): Child =>
    el(
      'div',
      { class: `clues ${className}` },
      clues.map(({ element }) => element),
    );
  return {
    around: (cells) =>
      el('div', { class: 'with-clues' }, el('span'), box('columns', above), box('rows', beside), cells),
    draw(isShaded) {
      for (const { line, element, wanted } of [...beside, ...above]) {
        element.classList.toggle('done', runsIn(line, isShaded) === wanted);
      }
    },
  };
}

export default defineBoard(marksMachine, (root, content, desk) => {
  const { view } = content;
  const grid = createGrid(view.width, view.height);
  const isBinary = view.mark === 'binary';
  const isOpen = (cell: Cell): boolean => isOpenMark(content, cell);
  let marks = desk.state().mark;
  let lit: ReadonlySet<Cell> = new Set();

  const printed = (cell: Cell): string =>
    view.blocks?.[cell] ?? view.given?.[cell] ?? view.printed?.[cell] ?? '';
  function look(cell: Cell): SquareLook {
    const value = at(marks, cell);
    const isBlock = view.blocks?.[cell] !== undefined;
    const isMarked = value !== EMPTY && !isBinary;
    const classes = [
      isBlock ? 'block' : !isOpen(cell) && (view.covered ? 'open' : 'fixed'),
      view.covered && isOpen(cell) && 'covered',
      view.tint && `tint-${(view.regions?.[cell] ?? 0) % 6}`,
      lit.has(cell) && 'lit',
      isMarked && (value === NO ? 'no' : view.mark === 'shade' ? 'shaded' : view.mark),
    ];
    const text = isBinary && value !== EMPTY ? NAMES.binary[value] : printed(cell);
    const icon = isMarked && value === YES ? ICONS[view.mark] : undefined;
    const words = [printed(cell), value !== EMPTY && NAMES[view.mark][value]].filter(Boolean).join(', ');
    return {
      markup: icon ?? (text === '' ? '' : `<b>${text}</b>`),
      className: classes.filter(Boolean).join(' '),
      label: words || (isBlock ? 'block' : ''),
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
      const to = isSecondButton ? crossOff(from) : nextMark(from, isBinary);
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
        ...(isBinary
          ? ([
              ['0', NO],
              ['1', YES],
            ] as const)
          : ([
              ['x', NO],
              ['X', NO],
            ] as const)),
      ]);
      const value = values.get(key);
      if (value === undefined || !isOpen(cell)) return false;
      desk.play([put(cell, value)]);
      return true;
    },
  });

  const clues = view.outside && createClues(grid, view.outside);
  const frame = clues?.around(squares.element) ?? squares.element;
  const widest = Math.max(0, ...(view.outside?.rows ?? []).map((clue) => clue.length));
  root.append(el('div', { class: 'grid-board' }, frame), el('p', { class: 'how' }, HOW[view.mark]));
  const columns = view.width + 0.2 + (clues ? widest * 0.62 + 0.3 : 0);
  fitCells(root, frame, { columns, signal: desk.signal });

  return {
    show(state, places) {
      marks = state.mark;
      if (view.light) lit = litSquares(content, marks);
      squares.draw(marksIn(places, 'mark'));
      clues?.draw((cell) => marks[cell] === YES);
    },
    goTo: ({ at: cell }) => squares.select(cell),
  };
});
