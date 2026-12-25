// A word search: drag along a word, or press its first and its last letter.
import { type Cell, at } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { cellsOnLine, searchMachine } from '../../machines/search.ts';
import { defineBoard } from '../board.ts';
import { el, fitCells } from '../dom.ts';
import { createLetterGrid } from './letter-grid.ts';

export default defineBoard(searchMachine, (root, { view, answer }, desk) => {
  const { letters, words, theme } = view;
  const grid = createGrid(view.width, view.height);
  let found = desk.state().position;
  /** The line being marked. */
  let line: { readonly from: Cell; readonly to: Cell; readonly isHeld: boolean } | null = null;

  const list = words.map((word) => el('li', {}, word));
  const status = el('p', { class: 'how', 'aria-live': 'polite' });

  function draw(): void {
    const marked = found.map((word) => answer.findIndex((entry) => entry.word === word));
    const now = line && cellsOnLine(grid, line);
    squares.drawTrails([
      ...marked.map((i) => ({ cells: at(answer, i).cells, className: `tone-${i % 8}` })),
      ...(now ? [{ cells: now, className: 'drawing' }] : []),
    ]);
    list.forEach((item, i) => item.classList.toggle('done', found.includes(at(words, i))));
    status.textContent = now
      ? `Now choose the last letter. So far: ${now.map((cell) => at(letters, cell)).join('')}`
      : `${found.length} of ${words.length} found. Drag along a word, or press its first and last letter.`;
  }

  const squares = createLetterGrid(letters, {
    grid,
    signal: desk.signal,
    press(cell) {
      if (!desk.isOpen()) return;
      line = { from: line?.from ?? cell, to: cell, isHeld: true };
      draw();
    },
    drag(cell) {
      if (!line) return;
      line = { ...line, to: cell };
      draw();
    },
    release() {
      if (!line) return;
      const { from, to } = line;
      if (from === to) {
        line = { from, to, isHeld: false }; // the first letter has been chosen: wait for the last one
        return;
      }
      line = null;
      desk.play([{ from, to }]);
      draw();
    },
    moved(cell) {
      if (!line || line.isHeld) return;
      line = { ...line, to: cell };
      draw();
    },
    key(key) {
      if (key !== 'Escape' || !line) return false;
      line = null;
      draw();
      return true;
    },
  });
  root.append(
    el('p', { class: 'note' }, `Theme: ${theme}`),
    el('div', { class: 'trace-board' }, squares.element, el('ul', { class: 'word-list' }, list)),
    status,
  );
  fitCells(root, squares.element, { columns: view.width + 0.2, largest: 46, signal: desk.signal });

  return {
    show({ position }, { hinted }) {
      found = position;
      line = null;
      draw();
      squares.draw({ wrong: new Set(), hinted });
    },
    goTo: (cell) => squares.select(cell),
  };
});
