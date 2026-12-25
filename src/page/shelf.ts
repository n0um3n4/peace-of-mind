// The front page: every kind of puzzle, three for today, and games that are waiting to be finished.
import { at } from '../core/address.ts';
import { LEVELS } from '../core/level.ts';
import { createRng } from '../core/random.ts';
import type { Memory } from '../game/memory.ts';
import { FAMILIES, PUZZLE_IDS, entryOf } from '../puzzles/catalog.ts';
import { linkTo, seedOfTheDay } from './address.ts';
import { type Child, el, fillWith } from './dom.ts';
import { createEmblem } from './emblems.ts';
import { createPiece } from './piece.ts';

const card = (link: string, title: string, about: string, note: Child = null): HTMLElement =>
  el('a', { class: 'card', href: link }, el('b', {}, title), el('span', {}, about), note);
const cards = (list: readonly HTMLElement[]): HTMLElement => el('div', { class: 'cards' }, list);

export function showShelf(page: HTMLElement, memory: Memory): void {
  document.title = `Peace of Mind · ${PUZZLE_IDS.length} kinds of logic puzzle`;

  // Drawn from the date, one per level, so everybody gets the same three.
  const seed = seedOfTheDay(new Date());
  const today = createRng(`today/${seed}`)
    .sample(PUZZLE_IDS, LEVELS.length)
    .map((id, i) => {
      const code = { id, level: at(LEVELS, i), seed };
      const isSolved = memory.isSolved(code);
      const { title, blurb } = entryOf(id);
      return card(linkTo(code), title, blurb, [
        el('small', {}, isSolved ? `${code.level}, solved` : code.level),
        createPiece(isSolved ? 'closed' : 'open'),
      ]);
    });
  const waiting = memory
    .unfinished()
    .slice(0, 3)
    .map((code) => card(linkTo(code), entryOf(code.id).title, `${code.level}, started but not finished`));

  const { search, families, nothing } = createCatalog(memory);
  page.className = 'shelf';
  fillWith(
    page,
    el(
      'section',
      { class: 'intro' },
      el(
        'div',
        {},
        el('h1', { tabindex: -1 }, 'Everything falls into place.'),
        el(
          'p',
          {},
          `${PUZZLE_IDS.length} kinds of logic puzzle. Each one is made in your browser the moment you open it, and checked by a solver before you see it. So you never have to guess.`,
        ),
        el('p', {}, 'No account, no ads, no clock. Your games stay on this device.'),
      ),
      el('img', { src: 'board.svg', alt: '', width: 500, height: 300 }),
    ),
    el('section', { class: 'family today' }, el('h2', {}, 'Today’s three'), cards(today)),
    waiting.length > 0 && el('section', { class: 'family' }, el('h2', {}, 'Carry on with'), cards(waiting)),
    search,
    families,
    nothing,
  );
}

/** All puzzles by family, and a box to search them. */
function createCatalog(memory: Memory): Record<'search' | 'families' | 'nothing', Child> {
  const families = FAMILIES.map(({ id: family, title: name, puzzles }) => {
    const entries = puzzles.map(({ id, title, blurb }) => {
      const times = memory.timesSolved(id);
      const note = times > 0 && el('small', {}, `${times} solved`);
      return { words: `${title} ${blurb}`.toLowerCase(), element: card(linkTo({ id }), title, blurb, note) };
    });
    const own = cards(entries.map(({ element }) => element));
    return {
      entries,
      element: el('section', { class: 'family' }, el('h2', {}, createEmblem(family), name), own),
    };
  });
  const nothing = el('p', { class: 'loading', role: 'status' });
  const search = el('input', {
    type: 'search',
    id: 'search',
    placeholder: 'Find a puzzle',
    'aria-label': 'Find a puzzle',
    autocomplete: 'off',
  });
  search.addEventListener('input', () => {
    const wanted = search.value.trim().toLowerCase();
    for (const { entries, element: family } of families) {
      for (const { words, element } of entries) element.hidden = !words.includes(wanted);
      family.hidden = entries.every(({ element }) => element.hidden);
    }
    nothing.textContent = families.every(({ element }) => element.hidden) ? 'No puzzle matches that.' : '';
  });
  return { search, families: families.map(({ element }) => element), nothing };
}
