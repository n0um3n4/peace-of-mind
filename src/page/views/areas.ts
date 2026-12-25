// Cutting a grid into rectangles: drag from one corner to the opposite one, or press both corners in turn.
import type { Cell } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { count } from '../../core/text.ts';
import {
  type Area,
  areaAt,
  areaBetween,
  areasMachine,
  areasOn,
  cellsIn,
  drawArea,
  erase,
} from '../../machines/areas.ts';
import { defineBoard, marksIn } from '../board.ts';
import { el, fitCells, svgEl } from '../dom.ts';
import { drawOverlay } from './overlay.ts';
import { createSquares } from './squares.ts';

const HOW =
  'Drag from one corner of a rectangle to the opposite one, or press both corners in turn. Press a rectangle to remove it.';

export default defineBoard(areasMachine, (root, { view }, desk) => {
  const grid = createGrid(view.width, view.height);
  let sheet = desk.state();
  /** The rectangle being drawn, which is not on the sheet yet. */
  let draft: { readonly from: Cell; readonly to: Cell; readonly isHeld: boolean } | null = null;

  const layer = svgEl('g');
  const overlay = drawOverlay(view, grid);
  overlay.append(layer);
  const status = el('p', { class: 'how', 'aria-live': 'polite' });

  function draw(): void {
    const outline = ({ topLeft, bottomRight }: Area, className: string): SVGRectElement => {
      const [x, y] = [grid.xOf(topLeft), grid.yOf(topLeft)];
      return svgEl('rect', {
        class: className,
        x: x + 0.06,
        y: y + 0.06,
        width: grid.xOf(bottomRight) - x + 0.88,
        height: grid.yOf(bottomRight) - y + 0.88,
        rx: 0.08,
      });
    };
    const next = draft && areaBetween(grid, draft.from, draft.to);
    layer.replaceChildren(
      ...areasOn(grid, sheet).map((area) => outline(area, 'area')),
      ...(next ? [outline(next, 'area drawing')] : []),
    );
    if (!next) {
      status.textContent = HOW;
      return;
    }
    const width = grid.xOf(next.bottomRight) - grid.xOf(next.topLeft) + 1;
    const height = grid.yOf(next.bottomRight) - grid.yOf(next.topLeft) + 1;
    status.textContent = `${width} × ${height} = ${count(width * height, 'square')}`;
  }

  const squares = createSquares({
    grid,
    overlay,
    signal: desk.signal,
    look(cell) {
      const number = view.given[cell] ?? null;
      const area = areaAt(grid, sheet, cell);
      const inside = area && `in a rectangle of ${cellsIn(grid, area).length}`;
      return {
        markup: number === null ? '' : `<b>${number}</b>`,
        className: area ? 'in-area' : '',
        label: [number, inside].filter(Boolean).join(', '),
      };
    },
    press(cell) {
      if (!desk.isOpen()) return;
      draft = { from: draft?.from ?? cell, to: cell, isHeld: true };
      draw();
    },
    drag(cell) {
      if (!draft) return;
      draft = { ...draft, to: cell };
      draw();
    },
    release() {
      if (!draft) return;
      const { from, to } = draft;
      const under = from === to ? areaAt(grid, sheet, from) : undefined;
      if (from === to && !under) {
        draft = { from, to, isHeld: false }; // one corner has been chosen: wait for the other
        return;
      }
      draft = null;
      desk.play(under ? [erase(under)] : drawArea(grid, sheet, areaBetween(grid, from, to)));
    },
    moved(cell) {
      if (!draft || draft.isHeld) return;
      draft = { ...draft, to: cell };
      draw();
    },
    key(key) {
      if (key !== 'Escape' || !draft) return false;
      draft = null;
      draw();
      return true;
    },
  });
  root.append(el('div', { class: 'grid-board' }, squares.element), status);
  fitCells(root, squares.element, { columns: view.width + 0.2, signal: desk.signal });

  return {
    show(state, marks) {
      sheet = state;
      draft = null;
      draw();
      // A wrong rectangle is one mistake, but all of its squares are marked.
      const { wrong, hinted } = marksIn(marks, 'area');
      const areas = areasOn(grid, sheet).filter(({ topLeft }) => wrong.has(topLeft));
      squares.draw({ wrong: new Set(areas.flatMap((area) => cellsIn(grid, area))), hinted });
    },
    goTo: ({ at: cell }) => squares.select(cell),
  };
});
