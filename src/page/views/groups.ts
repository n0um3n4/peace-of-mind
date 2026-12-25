// Sixteen words, four hidden groups of four. Which words are picked and how they are laid out is nobody's business
// but the view's: it becomes a move only when the player presses Submit.
import { createRng } from '../../core/random.ts';
import { groupsMachine } from '../../machines/groups.ts';
import { newSeed } from '../address.ts';
import { defineBoard } from '../board.ts';
import { button, el } from '../dom.ts';

export default defineBoard(groupsMachine, (root, { view, answer }, desk) => {
  const { size } = view;
  let words = view.words;
  let picked: readonly string[] = [];

  const found = el('div', { class: 'found-groups' });
  const tiles = el('div', { class: 'word-tiles' });
  const status = el('p', { class: 'how', 'aria-live': 'polite' });
  const submit = button(
    'Submit',
    () => {
      const guess = picked;
      if (desk.isOpen()) desk.play([{ guess }]);
    },
    { class: 'tool', 'data-do': 'submit' },
  );

  const isFound = (word: string): boolean =>
    answer.some((group) => group.words.includes(word) && desk.state().position.found.includes(group.name));
  function draw(): void {
    const { position } = desk.state();
    picked = picked.filter((word) => !isFound(word));
    found.replaceChildren(
      ...position.found.map((name) => {
        const id = answer.findIndex((group) => group.name === name);
        const members = answer[id]?.words.join(', ');
        return el('div', { class: `found-group tone-${id}` }, el('b', {}, name), el('span', {}, members));
      }),
    );
    tiles.replaceChildren(
      ...words
        .filter((word) => !isFound(word))
        .map((word) => {
          const isPicked = picked.includes(word);
          return button(word, () => toggle(word), {
            class: `word-tile${isPicked ? ' picked' : ''}`,
            'data-word': word,
            'aria-pressed': String(isPicked),
          });
        }),
    );
    submit.disabled = picked.length !== size;
    const { misses } = position;
    status.textContent = `Choose ${size} words that belong together. ${misses > 0 ? `Wrong tries: ${misses}.` : ''}`;
  }
  function toggle(word: string): void {
    if (picked.includes(word)) picked = picked.filter((other) => other !== word);
    else if (picked.length < size) picked = [...picked, word];
    draw();
    tiles.querySelector<HTMLElement>(`[data-word="${CSS.escape(word)}"]`)?.focus({ preventScroll: true });
  }
  const clear = (): void => {
    picked = [];
    draw();
  };
  const mix = (): void => {
    words = createRng(newSeed()).shuffle(words);
    draw();
  };
  root.append(
    found,
    tiles,
    el(
      'div',
      { class: 'row-of-tools' },
      submit,
      button('Clear', clear, { class: 'tool', 'data-do': 'clear' }),
      button('Mix up', mix, { class: 'tool', 'data-do': 'mix' }),
    ),
    status,
  );

  return {
    show: draw,
    goTo(two) {
      picked = two;
      draw();
    },
  };
});
