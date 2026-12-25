// Sliding tiles, with numbers or with pieces of a picture.
import { at, range } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { count } from '../../core/text.ts';
import { gapIn, slideMachine, solvedTiles, stepsTo } from '../../machines/slide.ts';
import { defineBoard } from '../board.ts';
import { arrowIn, button, el, fitCells, fromMarkup, isShortcut, placeName } from '../dom.ts';

const PICTURE = 300; // pictures are drawn 300 units wide and high

export default defineBoard(slideMachine, (root, { view }, desk) => {
  const { size, best, picture, numbers } = view;
  const grid = createGrid(size);
  const home = solvedTiles(grid);
  const tilesNow = () => desk.state().position.tiles;

  /** The part of the picture that belongs on a tile, as a drawing of its own. */
  const cropFor = (tile: number): DocumentFragment | null => {
    if (picture === undefined) return null;
    const piece = PICTURE / size;
    const place = at(grid.cells, tile - 1);
    const box = [grid.xOf(place) * piece, grid.yOf(place) * piece, piece, piece].join(' ');
    return fromMarkup(`<svg viewBox="${box}" aria-hidden="true">${picture}</svg>`);
  };
  const tiles = range(grid.size - 1).map((i) => {
    const tile = i + 1;
    const push = (): void => {
      const tilesHere = tilesNow();
      desk.play(stepsTo(grid, tilesHere, at(grid.cells, tilesHere.indexOf(tile))));
    };
    const isNumbered = picture === undefined || numbers === true;
    return button([cropFor(tile), isNumbered && el('b', {}, String(tile))], push, {
      class: picture === undefined ? 'slide-tile' : 'slide-tile picture',
      'data-tile': tile,
    });
  });
  const board = el(
    'div',
    {
      class: 'slide-board',
      style: `--size:${size}`,
      tabindex: 0,
      role: 'group',
      'aria-label': 'Sliding tiles. The arrow keys push a tile into the gap.',
    },
    tiles,
  );
  board.addEventListener('keydown', (event) => {
    const arrow = arrowIn(event);
    if (!arrow || isShortcut(event)) return;
    event.preventDefault();
    // The arrow says which way a tile moves, so the tile comes from the other side of the gap.
    const [cell] = grid.ray(gapIn(grid, tilesNow()), [-arrow[0], -arrow[1]]);
    if (cell !== undefined) desk.play([cell]);
  });
  const status = el('p', { class: 'how', 'aria-live': 'polite' });
  const finished =
    picture !== undefined &&
    el(
      'figure',
      { class: 'preview' },
      fromMarkup(`<svg viewBox="0 0 ${PICTURE} ${PICTURE}" aria-hidden="true">${picture}</svg>`),
      el('figcaption', {}, 'The finished picture'),
    );
  root.append(el('div', { class: 'slide-area' }, board, finished), status);
  fitCells(root, board, {
    columns: size + 0.2,
    largest: picture === undefined ? 88 : 104,
    signal: desk.signal,
  });

  let isFirst = true;
  return {
    show({ position, taken }) {
      // Tiles glide from move to move. When the board appears they should just be there.
      if (!isFirst) board.classList.add('moving');
      isFirst = false;
      tiles.forEach((element, i) => {
        const cell = at(grid.cells, position.tiles.indexOf(i + 1));
        element.style.transform = `translate(${grid.xOf(cell) * 100}%, ${grid.yOf(cell) * 100}%)`;
        element.classList.toggle('home', home[cell] === i + 1);
        element.ariaLabel = `Tile ${i + 1}: ${placeName(grid, cell)}`;
      });
      const fewest = best === null ? '' : ` (fewest possible: ${best})`;
      status.textContent = `${count(taken.length, 'move')}${fewest}. Press a tile in line with the gap, or use the arrow keys.`;
    },
  };
});
