// A word ladder: some rungs are printed, the others are for typing.
import { at, createAddresses } from '../../core/address.ts';
import { type Rung, ladderMachine, problemWith } from '../../machines/ladder.ts';
import { defineBoard } from '../board.ts';
import { el } from '../dom.ts';
import { letterField, setText } from './letter-field.ts';

export default defineBoard(ladderMachine, (root, content, desk) => {
  const { rungs } = content.view;
  const length = Math.max(...rungs.map((text) => text?.length ?? 0));
  const rows = createAddresses<Rung>(rungs.length).map((rung) => {
    const text = at(rungs, rung);
    const write = (word: string): void => desk.play([{ bank: 'rung', at: rung, value: word }]);
    const input = text === null ? letterField(length, `Rung ${rung + 1}`, write, { 'data-row': rung }) : null;
    const printed = el('span', { class: 'letters-in fixed', style: `--length:${length}` }, text);
    const remark = el('span', { class: 'remark' });
    return { rung, input, remark, element: el('div', { class: 'type-row' }, input ?? printed, remark) };
  });
  root.append(
    el(
      'div',
      { class: 'type-rows' },
      rows.map(({ element }) => element),
    ),
  );

  return {
    show(state) {
      for (const { rung, input, remark } of rows) {
        if (input) setText(input, at(state.rung, rung));
        remark.textContent = problemWith(content, state, rung);
      }
    },
  };
});
