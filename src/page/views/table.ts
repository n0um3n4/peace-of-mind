// A table of possibilities, one row per person or category, with the clues beside it.
import { at, createAddresses } from '../../core/address.ts';
import { type Clue, chipLook, pressChip, ruleOut, tableMachine } from '../../machines/table.ts';
import type { Slot } from '../../machines/content.ts';
import { defineBoard, marksIn } from '../board.ts';
import { button, el } from '../dom.ts';

const SPOKEN = { chosen: 'chosen', out: 'ruled out', possible: 'possible' };

export default defineBoard(tableMachine, (root, content, desk) => {
  const { clues, columns, rows } = content.view;
  const slots = createAddresses<Slot>(rows.length * columns.length);
  const rowOf = (slot: Slot) => at(rows, Math.floor(slot / columns.length));

  /** Every word that can be chosen for a field. */
  const chips = slots.map((slot) =>
    rowOf(slot).choices.map((word, choice) => {
      const press = (): void => desk.play(pressChip(desk.state(), slot, choice));
      const chip = button(word, press, { class: 'chip', 'data-cell': slot, 'data-choice': choice });
      chip.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        desk.play(ruleOut(desk.state(), slot, choice));
      });
      return chip;
    }),
  );
  const clueItems = createAddresses<Clue>(clues.length).map((clue) => {
    const { who, text } = at(clues, clue);
    const crossOff = (): void => desk.play([{ bank: 'used', at: clue, value: !at(desk.state().used, clue) }]);
    return el(
      'li',
      {},
      button([who !== undefined && el('b', {}, `${who}: `), text], crossOff, { class: 'clue-line' }),
    );
  });

  root.append(
    el(
      'div',
      { class: 'table-board' },
      el(
        'section',
        {},
        el('h2', {}, 'Clues'),
        el('ol', { class: 'clue-list' }, clueItems),
        el('p', { class: 'how' }, 'Press a clue to cross it off.'),
      ),
      el(
        'section',
        { class: 'scroll' },
        el(
          'table',
          {},
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              el('td'),
              columns.map((name) => el('th', { scope: 'col' }, name)),
            ),
          ),
          el(
            'tbody',
            {},
            rows.map(({ label, choices }, row) => {
              const fields = chips.slice(row * columns.length, (row + 1) * columns.length);
              const className = choices.length < 3 ? 'chips pair' : 'chips';
              const cells = fields.map((words) => el('td', {}, el('div', { class: className }, words)));
              return el('tr', {}, el('th', { scope: 'row' }, label), cells);
            }),
          ),
        ),
        el('p', { class: 'how' }, 'Press a word to choose it, again to rule it out, once more to clear it.'),
      ),
    ),
  );

  return {
    show(state, marks) {
      const { wrong, hinted } = marksIn(marks, 'choice');
      const wronglyOut = marksIn(marks, 'out').wrong;
      for (const slot of slots) {
        const { label, choices } = rowOf(slot);
        at(chips, slot).forEach((chip, choice) => {
          const look = chipLook(content, state, slot, choice);
          const isOwnMark = look !== 'possible';
          const classes = [
            'chip',
            look !== 'possible' && look,
            isOwnMark && (wrong.has(slot) || wronglyOut.has(slot)) && 'wrong',
            slot === hinted && look === 'chosen' && 'hinted',
          ];
          chip.className = classes.filter(Boolean).join(' ');
          chip.ariaLabel = `${label}, ${at(columns, slot % columns.length)}: ${at(choices, choice)}, ${SPOKEN[look]}`;
        });
      }
      clueItems.forEach((item, i) => item.classList.toggle('used', state.used[i] === true));
    },
  };
});
