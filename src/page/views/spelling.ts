// One word to type: from scrambled letters, or from a word wheel.
import { at } from '../../core/address.ts';
import { spellingMachine, usedTiles, wordOn, writeWord } from '../../machines/spelling.ts';
import { defineBoard } from '../board.ts';
import { button, el } from '../dom.ts';
import { letterField, setText } from './letter-field.ts';

export default defineBoard(spellingMachine, (root, { view, answer }, desk) => {
  const { look, letters, note } = view;
  const word = (): string => wordOn(desk.state());
  const write = (text: string): void => desk.play(writeWord(text));

  const input = letterField(answer.length, 'Your word', write);
  const tiles = letters.map((letter, i) => {
    const add = (): void => {
      if (usedTiles(letters, word())[i] === false) write(word() + letter);
    };
    return button(letter, add, { class: 'letter-tile', style: `--i:${i}` });
  });
  const clear = button(
    'Clear',
    () => {
      write('');
      input.focus();
    },
    { class: 'tool' },
  );
  const remark = el('span', { class: 'remark' });
  root.append(
    el('div', { class: look }, tiles),
    el('p', { class: 'note' }, note),
    el('div', { class: 'type-row' }, input, remark),
    el('div', { class: 'row-of-tools' }, clear),
  );

  return {
    show(state) {
      const text = wordOn(state);
      const used = usedTiles(letters, text);
      setText(input, text);
      tiles.forEach((tile, i) => tile.classList.toggle('used', at(used, i)));
      const hasStranger = text.length > used.filter(Boolean).length;
      const isWrong = text.length === answer.length && text !== answer;
      remark.textContent = hasStranger ? 'uses a letter that is not there' : isWrong ? 'not the word' : '';
    },
  };
});
