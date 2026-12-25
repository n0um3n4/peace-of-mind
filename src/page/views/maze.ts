// A word hidden along a winding path: press or drag from letter to letter.
import { at } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { dragPath, mazeMachine, pathOn, pressPath, writePath } from '../../machines/maze.ts';
import { defineBoard } from '../board.ts';
import { el, fitCells } from '../dom.ts';
import { createLetterGrid } from './letter-grid.ts';

const HOW = 'Press or drag from letter to letter. Press the last letter again to go back.';

export default defineBoard(mazeMachine, (root, { view }, desk) => {
  const { letters, theme, length } = view;
  const grid = createGrid(view.width, view.height);
  let path = pathOn(desk.state());
  const status = el('p', { class: 'how', 'aria-live': 'polite' });

  const squares = createLetterGrid(letters, {
    grid,
    signal: desk.signal,
    look: (cell) => (path.includes(cell) ? { label: `letter ${path.indexOf(cell) + 1} of your path` } : {}),
    press: (cell) => desk.preview(writePath(pressPath(grid, path, cell, length))),
    drag: (cell) => desk.preview(writePath(dragPath(grid, path, cell, length))),
    release: () => desk.play(writePath(path)),
  });
  root.append(
    el('p', { class: 'note' }, `Theme: ${theme} (${length} letters)`),
    el('div', { class: 'trace-board' }, squares.element),
    status,
  );
  fitCells(root, squares.element, { columns: view.width + 0.2, largest: 46, signal: desk.signal });

  return {
    show(state) {
      path = pathOn(state);
      squares.drawTrails(path.length > 0 ? [{ cells: path, className: 'tone-0' }] : []);
      squares.draw({ wrong: new Set(), hinted: null });
      const word = path.map((cell) => at(letters, cell)).join('');
      status.textContent = path.length > 0 ? `${word} (${path.length} of ${length})` : HOW;
    },
  };
});
