// A text field with one box per letter.
import { lettersOf } from '../../machines/spelling.ts';
import { el } from '../dom.ts';

/** Whatever is typed or pasted, only its letters arrive at `change`. */
export function letterField(
  length: number,
  label: string,
  change: (word: string) => void,
  attributes: Readonly<Record<string, number>> = {},
): HTMLInputElement {
  const input = el('input', {
    type: 'text',
    class: 'letters-in',
    style: `--length:${length}`,
    maxlength: length,
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: 'false',
    'aria-label': `${label}, ${length} letters`,
    ...attributes,
  });
  input.addEventListener('input', () => change(lettersOf(input.value)));
  return input;
}

/** Writing the same text again would move the text cursor to the end, so only do it when it differs. */
export function setText(input: HTMLInputElement, text: string): void {
  if (input.value !== text) input.value = text;
}
