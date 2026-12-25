// The front page: every kind of puzzle, and three for today.
import { at } from '../core/address.ts';
import { LEVELS } from '../core/level.ts';
import { createRng } from '../core/random.ts';
import { FAMILIES, PUZZLE_IDS, entryOf } from '../puzzles/catalog.ts';
import { linkTo, seedOfTheDay } from './address.ts';
import { type Child, el, fillWith } from './dom.ts';

const card = (link: string, title: string, about: string): HTMLElement =>
  el('a', { class: 'card', href: link }, el('b', {}, title), el('span', {}, about));
const cards = (list: readonly HTMLElement[]): HTMLElement => el('div', { class: 'cards' }, list);

export function showShelf(page: HTMLElement): void {
  document.title = 'Peace of Mind';

  // Drawn from the date, one per level, so everybody gets the same three.
  const seed = seedOfTheDay(new Date());
  const today = createRng(`today/${seed}`)
    .sample(PUZZLE_IDS, LEVELS.length)
    .map((id, i) => {
      const [level, { title, blurb }] = [at(LEVELS, i), entryOf(id)];
      return card(linkTo({ id, level, seed }), title, `${level}: ${blurb}`);
    });

  const { search, families, nothing } = createCatalog();
  page.className = 'shelf';
  fillWith(
    page,
    el(
      'section',
      { class: 'intro' },
      el('h1', { tabindex: -1 }, `${PUZZLE_IDS.length} kinds of puzzle, made on your computer`),
      el(
        'p',
        {},
        'Every puzzle is built the moment you open it, and checked by a solver before you see it. There is no account and no server behind it.',
      ),
    ),
    el('section', { class: 'family today' }, el('h2', {}, 'Today’s three'), cards(today)),
    search,
    families,
    nothing,
  );
}

/** All puzzles by family, and a box to search them. */
function createCatalog(): Record<'search' | 'families' | 'nothing', Child> {
  const families = FAMILIES.map(({ title: name, puzzles }) => {
    const entries = puzzles.map(({ id, title, blurb }) => ({
      words: `${title} ${blurb}`.toLowerCase(),
      element: card(linkTo({ id }), title, blurb),
    }));
    const own = cards(entries.map(({ element }) => element));
    return { entries, element: el('section', { class: 'family' }, el('h2', {}, name), own) };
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
