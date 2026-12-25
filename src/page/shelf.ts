// The front page: every kind of puzzle.
import { FAMILIES } from '../puzzles/catalog.ts';
import { linkTo } from './address.ts';
import { el, fillWith } from './dom.ts';

const card = (link: string, title: string, about: string): HTMLElement =>
  el('a', { class: 'card', href: link }, el('b', {}, title), el('span', {}, about));
const cards = (list: readonly HTMLElement[]): HTMLElement => el('div', { class: 'cards' }, list);

export function showShelf(page: HTMLElement): void {
  document.title = 'Peace of Mind';

  page.className = 'shelf';
  fillWith(
    page,
    el(
      'section',
      { class: 'intro' },
      el('h1', { tabindex: -1 }, 'Puzzles, made on your computer'),
      el(
        'p',
        {},
        'Every puzzle is built the moment you open it, and checked by a solver before you see it. There is no account and no server behind it.',
      ),
    ),
    FAMILIES.map(({ title: name, puzzles }) =>
      el(
        'section',
        { class: 'family' },
        el('h2', {}, name),
        cards(puzzles.map(({ id, title, blurb }) => card(linkTo({ id }), title, blurb))),
      ),
    ),
  );
}
