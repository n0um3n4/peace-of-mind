// One word to type: from scrambled letters, or from a word wheel.
import { type Address, at, createAddresses } from '../core/address.ts';
import { textLike } from '../core/parse.ts';
import type { SpellingContent } from './content.ts';
import type { SheetMachine } from './answer.ts';
import { type Put, type Sheet, sheetMoves } from './sheet.ts';

export type SpellingBanks = { text: { at: Address<'text'>; value: string } };
const ONLY = at(createAddresses<Address<'text'>>(1), 0);

export const writeWord = (value: string): readonly Put<SpellingBanks>[] => [
  { bank: 'text', at: ONLY, value },
];
export const wordOn = ({ text }: Sheet<SpellingBanks>): string => at(text, ONLY);
/** What is left of a text when only its letters count. */
export const lettersOf = (text: string): string => text.toUpperCase().replaceAll(/[^A-Z]/g, '');

/** For each letter tile: has the word used it up? Every tile counts once. */
export function usedTiles(tiles: readonly string[], word: string): readonly boolean[] {
  const left = [...word];
  return tiles.map((tile) => {
    const found = left.indexOf(tile);
    if (found >= 0) left.splice(found, 1);
    return found >= 0;
  });
}

export function spellingMachine({ answer }: SpellingContent): SheetMachine<SpellingBanks> {
  const moves = sheetMoves<SpellingBanks>({
    text: { blank: [''], parse: textLike(new RegExp(`^[A-Z]{0,${answer.length}}$`)) },
  });
  return {
    ...moves,
    isSolved: (sheet) => wordOn(sheet) === answer,
    finish: () => writeWord(answer),
    mistakes: (sheet) => (answer.startsWith(wordOn(sheet)) ? [] : [{ bank: 'text', at: ONLY }]),
    hint(sheet) {
      const word = wordOn(sheet);
      if (word === answer) return null;
      // Keep what is right and add one letter.
      const isRight = (letter: string, i: number): boolean => letter === word[i];
      const right = [...answer].findIndex((letter, i) => !isRight(letter, i));
      const next = answer.slice(0, right + 1);
      const text = right === 0 ? `It starts with ${next}.` : `The next letter is ${next.at(-1)}: ${next}…`;
      return { text, program: writeWord(next) };
    },
  };
}
