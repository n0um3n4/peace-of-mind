// Getting everything across the river without anyone being eaten.
import { at, range } from '../../core/address.ts';
import { count } from '../../core/text.ts';
import { type Bank, type Load, riverMachine } from '../../machines/river.ts';
import { defineBoard } from '../board.ts';
import { button, el } from '../dom.ts';

const BANKS: readonly { readonly bank: Bank; readonly name: string }[] = [
  { bank: 'near', name: 'Near bank' },
  { bank: 'far', name: 'Far bank' },
];

export default defineBoard(riverMachine, (root, { view }, desk) => {
  const { items, eats, seats, best } = view;
  let { position, taken } = desk.state();
  /** Who has been put in the boat. It becomes a move when the farmer rows. */
  let load: Load = [];

  const banks = BANKS.map(({ bank, name }) => ({ bank, name, list: el('div', { class: 'passengers' }) }));
  const [near, far] = banks.map(({ name, list }) =>
    el('section', { class: 'bank' }, el('h2', {}, name), list),
  );
  const boat = el('div', { class: 'boat' });
  const cross = button('Row across', () => desk.play([load]), { class: 'tool main', 'data-do': 'cross' });
  const status = el('p', { class: 'how', 'aria-live': 'polite' });
  const dangers = eats
    .map(([hunter, prey]) => `the ${at(items, hunter)} eats the ${at(items, prey)}`)
    .join('; ');
  root.append(
    el('div', { class: 'river' }, near, el('section', { class: 'water-lane' }, boat, cross), far),
    el(
      'p',
      { class: 'note' },
      `The boat holds the farmer and ${count(seats, 'passenger')}. Left alone together: ${dangers}.`,
    ),
    status,
  );

  const token = (i: number): HTMLButtonElement =>
    button(at(items, i), () => toggle(i), {
      class: load.includes(i) ? 'passenger aboard' : 'passenger',
      'data-item': at(items, i),
      disabled: !desk.isOpen() || at(position.banks, i) !== position.farmer,
      'aria-pressed': String(load.includes(i)),
    });
  function draw(): void {
    for (const { bank, list } of banks) {
      const waiting = range(items.length).filter((i) => position.banks[i] === bank && !load.includes(i));
      list.replaceChildren(...waiting.map(token));
    }
    boat.replaceChildren(el('span', { class: 'farmer' }, 'farmer'), ...load.map(token));
    boat.classList.toggle('far', position.farmer === 'far');
    cross.textContent = position.farmer === 'far' ? '← Row back' : 'Row across →';
    cross.disabled = !desk.isOpen();
    status.textContent = `${count(taken.length, 'crossing')} (fewest possible: ${best}). Press a passenger to put it in the boat or take it out.`;
  }
  function toggle(i: number): void {
    if (load.includes(i)) load = load.filter((other) => other !== i);
    else if (load.length < seats) load = [...load, i];
    else {
      desk.say(`The boat only holds ${count(seats, 'passenger')}.`, 'bad');
      return;
    }
    draw();
    // The button was drawn again somewhere else, so take the keyboard focus there.
    root
      .querySelector<HTMLElement>(`[data-item="${CSS.escape(at(items, i))}"]`)
      ?.focus({ preventScroll: true });
  }

  return {
    show(state) {
      ({ position, taken } = state);
      load = [];
      draw();
    },
  };
});
