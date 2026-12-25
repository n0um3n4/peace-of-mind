// Multiple choice. A wrong pick is not the end: it shows what that option gets wrong, and you go on.
import { at, createAddresses } from '../../core/address.ts';
import { letterFor } from '../../core/text.ts';
import { type OptionId, choiceMachine, pick } from '../../machines/choice.ts';
import { defineBoard } from '../board.ts';
import { button, el, fromMarkup, isShortcut, isTyping } from '../dom.ts';

export default defineBoard(choiceMachine, (root, { view, answer, explain }, desk) => {
  const options = createAddresses<OptionId>(view.options.length).map((id) => {
    const { html, why } = at(view.options, id);
    const reason = el('span', { class: 'why' });
    const parts = [
      el('span', { class: 'letter' }, letterFor(id)),
      el('span', { class: 'content' }, fromMarkup(html)),
      reason,
    ];
    return { id, why, reason, button: button(parts, () => desk.play(pick(id)), { 'data-option': id }) };
  });
  const reasons = el(
    'div',
    { class: 'explain', hidden: true },
    el('h2', {}, 'Why'),
    explain.map((text) => (text.startsWith('<') ? fromMarkup(text) : el('p', {}, fromMarkup(text)))),
  );
  root.append(
    el('p', { class: 'prompt' }, view.prompt),
    el('div', { class: 'stage' }, fromMarkup(view.stage)),
    el(
      'div',
      { class: `options ${view.layout}` },
      options.map((option) => option.button),
    ),
    reasons,
  );
  window.addEventListener(
    'keydown',
    (event) => {
      if (isShortcut(event) || isTyping(event)) return;
      const option = options.find(({ id }) => letterFor(id) === event.key.toUpperCase());
      if (option && !option.button.disabled) desk.play(pick(option.id));
    },
    { signal: desk.signal },
  );

  return {
    show({ option: states }) {
      const isDone = states[answer] === 'picked';
      for (const { id, why, reason, button: made } of options) {
        const state = at(states, id);
        const look = { open: '', out: 'gone', picked: id === answer ? 'right' : 'wrong' }[state];
        // Once solved, every option explains itself. Often the wrong ones teach more than the right one.
        const isSettled = isDone || state !== 'open';
        made.className = `option ${look}`;
        made.disabled = isSettled;
        reason.textContent = isSettled ? why : '';
      }
      reasons.hidden = !isDone;
    },
  };
});
