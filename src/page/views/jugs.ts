// Two jugs, a tap and a drain.
import { at } from '../../core/address.ts';
import { count } from '../../core/text.ts';
import { type Amounts, POURS, type Pour, jugsMachine, pourWater, sayPour } from '../../machines/jugs.ts';
import { defineBoard } from '../board.ts';
import { button, el } from '../dom.ts';

/** Every button belongs to the jug it changes first: filling to the jug that is filled, the others to the source. */
const ownerOf = ({ from, to }: Pour): number | string => (from === 'tap' ? to : from);
const kindOf = ({ from, to }: Pour): string => (from === 'tap' ? 'fill' : to === 'drain' ? 'empty' : 'pour');
const LABELS: Readonly<Record<string, string>> = { fill: 'Fill', empty: 'Empty' };

export default defineBoard(jugsMachine, (root, { view }, desk) => {
  const { capacity, target, best } = view;
  const tallest = Math.max(...capacity);
  const buttons = POURS.map((step) => {
    const [kind, owner] = [kindOf(step), ownerOf(step)];
    const label = LABELS[kind] ?? (owner === 0 ? 'Pour →' : '← Pour');
    const press = (): void => desk.play([step]);
    return { step, owner, element: button(label, press, { class: 'tool', 'data-move': `${kind} ${owner}` }) };
  });
  const jugs = capacity.map((size, i) => {
    const [water, amount] = [el('span', { class: 'water' }), el('b')];
    const jug = el('div', { class: 'jug', role: 'img', style: `--tall:${size / tallest}` }, water, amount);
    const own = buttons.filter(({ owner }) => owner === i).map(({ element }) => element);
    return {
      size,
      water,
      amount,
      jug,
      column: el('section', { class: 'jug-column' }, jug, el('p', {}, count(size, 'liter')), own),
    };
  });
  const status = el('p', { class: 'how', 'aria-live': 'polite' });
  const log = el('ol', { class: 'log' });
  root.append(
    el('p', { class: 'prompt' }, `Measure exactly ${count(target, 'liter')}.`),
    el(
      'div',
      { class: 'jugs' },
      jugs.map(({ column }) => column),
    ),
    status,
    log,
  );

  /** What was done so far, in words. The state keeps the steps, so this can be worked out again at any time. */
  function linesFor(taken: readonly Pour[]): string[] {
    let amounts: Amounts = capacity.map(() => 0);
    return taken.map((step) => {
      amounts = pourWater(view, amounts, step) ?? amounts;
      return `${sayPour(view, step)}: ${amounts.join(' and ')}`;
    });
  }

  return {
    show({ position, taken }) {
      jugs.forEach(({ size, water, amount, jug }, i) => {
        const here = at(position, i);
        water.style.height = `${(here / size) * 100}%`;
        amount.textContent = String(here);
        jug.ariaLabel = `The ${size}-liter jug holds ${count(here, 'liter')}`;
        jug.classList.toggle('done', here === target);
      });
      for (const { step, element } of buttons) {
        element.disabled = !desk.isOpen() || pourWater(view, position, step) === null;
      }
      status.textContent = `${count(taken.length, 'move')} (fewest possible: ${best}).`;
      log.replaceChildren(...linesFor(taken).map((line) => el('li', {}, line)));
    },
  };
});
