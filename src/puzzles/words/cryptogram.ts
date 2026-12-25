import { at } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { ALPHABET } from '../../core/text.ts';
import { PHRASES } from '../../data/phrases.ts';
import { definePuzzle } from '../recipe.ts';
import { createSymbols, publishCode } from './cipher.ts';

const LONGEST_IN_DICTIONARY = 9;

export default definePuzzle({
  board: 'cipher',
  levels: { easy: { spare: 6 }, medium: { spare: 3 }, hard: { spare: 0 } },
  rules: [
    'A saying is written in code. Every letter has been swapped for another one, the same way throughout.',
    'No letter stands for itself.',
    'Start with one-letter words, short words and double letters.',
  ],
  made: 'A proverb is put into a fresh random code. The solver compares every coded word with a 45,000-word dictionary, and letters are given away only where the dictionary leaves more than one reading.',
  generate(rng, { spare }) {
    const phrase = rng.pick(PHRASES).toUpperCase();
    // Shuffle until no letter lands on itself.
    const code = retry(() => {
      const mixed = rng.shuffle(ALPHABET);
      return mixed.every((letter, i) => letter !== ALPHABET[i]) ? mixed : null;
    });
    const letters = [...new Set(phrase.replaceAll(' ', ''))];
    const names = letters.map((letter) => at(code, ALPHABET.indexOf(letter)));
    const symbolFor = createSymbols(letters);
    const words = phrase.split(' ').map((word) => [...word].map(symbolFor));
    const entries = words
      .filter((symbols) => symbols.length <= LONGEST_IN_DICTIONARY)
      .map((symbols) => ({ symbols, label: `“${symbols.map((symbol) => at(names, symbol)).join('')}”` }));
    return publishCode(rng, { letters, names, entries, never: names }, spare, { layout: 'text', words });
  },
});
