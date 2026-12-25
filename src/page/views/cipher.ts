// A secret code. Every symbol stands for one letter, so a letter typed into one box appears wherever that symbol is.
import { at } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { ALPHABET } from '../../core/text.ts';
import { cipherMachine } from '../../machines/cipher.ts';
import type { CodeSymbol } from '../../machines/content.ts';
import { type Marked, defineBoard, marksIn } from '../board.ts';
import { arrowIn, button, el, fitCells, isShortcut } from '../dom.ts';

/** One place on the page where a symbol appears. */
interface Box {
  readonly symbol: CodeSymbol;
  readonly letter: HTMLElement;
  readonly button: HTMLButtonElement;
}

export default defineBoard(cipherMachine, (root, { view }, desk) => {
  const isGiven = (symbol: CodeSymbol): boolean => view.shown.includes(symbol);
  let letters = desk.state().letter;
  let marks: Marked<CodeSymbol> = { wrong: new Set(), hinted: null };

  const boxes: Box[] = []; // in reading order
  const createBox = (symbol: CodeSymbol): HTMLButtonElement => {
    const [i, letter] = [boxes.length, el('b')];
    const made = button([letter, el('small', {}, at(view.names, symbol))], () => select(i), {
      class: 'box',
      'data-symbol': symbol,
      tabindex: -1,
    });
    boxes.push({ symbol, letter, button: made });
    return made;
  };
  const board =
    view.layout === 'grid'
      ? el(
          'div',
          { class: 'cells cipher-grid', style: `--columns:${view.width}` },
          view.cells.map((symbol) =>
            symbol === null ? el('span', { class: 'cell block' }) : createBox(symbol),
          ),
        )
      : el(
          'div',
          { class: 'cipher-text' },
          view.words.map((word) => el('span', { class: 'word' }, word.map(createBox))),
        );
  let cursor = Math.max(
    0,
    boxes.findIndex(({ symbol }) => !isGiven(symbol)),
  );

  function draw(): void {
    const here = at(boxes, cursor).symbol;
    const isRepeated = (letter: string): boolean => letters.filter((other) => other === letter).length > 1;
    boxes.forEach(({ symbol, letter, button: box }, i) => {
      const text = at(letters, symbol);
      const classes = [
        'box',
        isGiven(symbol) && 'fixed',
        symbol === here && 'same',
        i === cursor && 'cursor',
        (marks.wrong.has(symbol) || (text !== '' && isRepeated(text))) && 'wrong',
        symbol === marks.hinted && 'hinted',
      ];
      box.className = classes.filter(Boolean).join(' ');
      letter.textContent = text;
      box.tabIndex = i === cursor ? 0 : -1;
      box.ariaLabel = `${at(view.names, symbol)}: ${text || 'empty'}${isGiven(symbol) ? ', given' : ''}`;
    });
    keys.forEach((key, i) => key.classList.toggle('used', letters.includes(at(ALPHABET, i))));
  }
  function select(i: number): void {
    cursor = i;
    draw();
    at(boxes, i).button.focus({ preventScroll: true });
  }
  function type(letter: string): void {
    const { symbol } = at(boxes, cursor);
    if (!isGiven(symbol)) desk.play([{ bank: 'letter', at: symbol, value: letter }]);
  }
  /** After typing, go on to the next box that is still empty. */
  function advance(): void {
    const next = boxes.findIndex(({ symbol }, i) => i > cursor && letters[symbol] === '');
    const first = boxes.findIndex(({ symbol }) => letters[symbol] === '');
    if (next >= 0 || first >= 0) select(next >= 0 ? next : first);
  }

  /** In a grid, up and down lead to the nearest letter in that column. */
  function moveAcross(step: -1 | 1): void {
    if (view.layout !== 'grid') return;
    const grid = createGrid(view.width, view.height);
    const filled = grid.cells.filter((cell) => view.cells[cell] !== null);
    const next = grid.ray(at(filled, cursor), [0, step]).find((cell) => filled.includes(cell));
    if (next !== undefined) select(filled.indexOf(next));
  }
  board.addEventListener('keydown', (event) => {
    if (isShortcut(event)) return;
    const [dx, dy] = arrowIn(event) ?? [0, 0];
    if (/^[a-z]$/i.test(event.key)) {
      type(event.key.toUpperCase());
      advance();
    } else if (event.key === 'Backspace' || event.key === 'Delete') type('');
    else if (dx !== 0) select((cursor + dx + boxes.length) % boxes.length);
    else if (dy !== 0) moveAcross(dy < 0 ? -1 : 1);
    else return;
    event.preventDefault();
  });

  const keys = ALPHABET.map((letter) =>
    button(letter, () => type(letter), { class: 'key', 'data-letter': letter }),
  );
  root.append(
    board,
    el(
      'div',
      { class: 'pad letters' },
      keys,
      button('Erase', () => type(''), { class: 'key wide' }),
    ),
    el(
      'p',
      { class: 'how' },
      'Choose a box and type a letter. It is filled in wherever the same symbol appears.',
    ),
  );
  if (view.layout === 'grid') {
    fitCells(root, board, { columns: view.width + 0.2, largest: 46, signal: desk.signal });
  }

  return {
    show(state, places) {
      letters = state.letter;
      marks = marksIn(places, 'letter');
      draw();
    },
    goTo({ at: symbol }) {
      cursor = boxes.findIndex((box) => box.symbol === symbol);
      draw();
    },
  };
});
