// The page around one puzzle: its name, the levels, how to play it and how it was made.
import { LEVELS } from '../core/level.ts';
import { entryOf } from '../puzzles/catalog.ts';
import type { PuzzleCode } from '../puzzles/code.ts';
import type { Puzzle } from '../puzzles/make.ts';
import { linkTo } from './address.ts';
import { el, fillWith } from './dom.ts';
import type { MakePuzzle } from './maker.ts';

export async function showPuzzle(
  page: HTMLElement,
  code: PuzzleCode,
  { make, signal }: { readonly make: MakePuzzle; readonly signal: AbortSignal },
): Promise<void> {
  document.title = `${entryOf(code.id).title} (${code.level}) · Peace of Mind`;

  const board = el(
    'div',
    { class: 'board' },
    el('p', { class: 'loading' }, 'Building a puzzle and checking it…'),
  );
  const side = el('aside');
  const beside = el('div', { class: 'beside' }, board, side);
  page.className = 'play';
  fillWith(page, titleRow(code), beside);

  try {
    const puzzle = await make(code, signal);
    fillWith(side, notesOn(puzzle));
    fillWith(board, el('p', { class: 'loading' }, 'It is ready, but there is no board to play it on yet.'));
  } catch (error) {
    if (signal.aborted) return; // the player is already somewhere else
    const why = error instanceof Error ? error.message : String(error);
    fillWith(
      board,
      el('p', { class: 'loading' }, `This puzzle could not be made: ${why}. Try “New puzzle”.`),
    );
  }
}

const titleRow = ({ id, level }: PuzzleCode): HTMLElement =>
  el(
    'div',
    { class: 'title-row' },
    el('h1', { tabindex: -1 }, entryOf(id).title),
    el(
      'nav',
      { class: 'levels', 'aria-label': 'Level' },
      LEVELS.map((name) =>
        el('a', { href: linkTo({ id, level: name }), 'aria-current': name === level && 'page' }, name),
      ),
    ),
    // An address without a seed always leads to a new puzzle.
    el('a', { class: 'tool main', href: linkTo({ id, level }), 'data-tool': 'new' }, 'New puzzle'),
  );

const notesOn = ({ rules, made, code }: Puzzle): HTMLElement[] => [
  el(
    'details',
    { open: true },
    el('summary', {}, 'How to play'),
    el(
      'ul',
      {},
      rules.map((rule) => el('li', {}, rule)),
    ),
  ),
  el(
    'details',
    {},
    el('summary', {}, 'How this puzzle was made'),
    el('p', {}, made),
    el('p', { class: 'seed' }, `Puzzle code: ${code.seed}`),
  ),
];
