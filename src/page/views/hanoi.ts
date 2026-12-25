// Tower of Hanoi: press a peg to pick up its top disc, press another to put it down.
import { range } from '../../core/address.ts';
import { count } from '../../core/text.ts';
import { PEGS, PEG_NAMES, hanoiMachine, topDisc } from '../../machines/hanoi.ts';
import type { Peg } from '../../machines/content.ts';
import { defineBoard } from '../board.ts';
import { button, el, isShortcut, isTyping } from '../dom.ts';

export default defineBoard(hanoiMachine, (root, { view }, desk) => {
  const { pegs: start, goal, best } = view;
  let { position: discs, taken } = desk.state();
  /** The peg a disc is being taken from. */
  let held: Peg | null = null;

  const pegs = PEGS.map((peg) => ({
    peg,
    element: button(null, () => press(peg), { class: peg === goal ? 'peg goal' : 'peg', 'data-peg': peg }),
  }));
  const status = el('p', { class: 'how', 'aria-live': 'polite' });
  root.append(
    el(
      'div',
      { class: 'hanoi', style: `--discs:${start.length}` },
      pegs.map(({ element }) => element),
    ),
    status,
  );
  window.addEventListener(
    'keydown',
    (event) => {
      const peg = PEGS.find((id) => String(id + 1) === event.key);
      if (peg !== undefined && !isShortcut(event) && !isTyping(event)) press(peg);
    },
    { signal: desk.signal },
  );

  function press(peg: Peg): void {
    if (!desk.isOpen()) return;
    const from = held;
    if (from === null) held = topDisc(discs, peg) === undefined ? null : peg;
    else held = null;
    draw();
    if (from !== null && from !== peg) desk.play([{ from, to: peg }]);
  }
  function draw(): void {
    for (const { peg, element } of pegs) {
      const here = range(discs.length).filter((disc) => discs[disc] === peg);
      const pole = el('span', { class: 'pole' });
      const drawn = here.map((disc) =>
        el('span', {
          class: `disc tone-${disc % 8}${peg === held && disc === here[0] ? ' held' : ''}`,
          style: `--w:${(disc + 2) / (discs.length + 1.4)}`,
        }),
      );
      element.replaceChildren(pole, ...drawn);
      const numbers = here.map((disc) => disc + 1).join(', ');
      element.ariaLabel = `${PEG_NAMES[peg]} peg${peg === goal ? ', the goal' : ''}: ${numbers ? `discs ${numbers} from the top` : 'empty'}`;
    }
    const next =
      held === null
        ? 'Press a peg to pick up its top disc, or use the keys 1, 2 and 3.'
        : 'Now choose where the disc goes.';
    status.textContent = `${count(taken.length, 'move')} (fewest possible: ${best}). ${next}`;
  }

  return {
    show(state) {
      ({ position: discs, taken } = state);
      held = null;
      draw();
    },
  };
});
