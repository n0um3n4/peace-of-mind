// A secret code: every symbol stands for one letter, so filling in a symbol fills it in everywhere.
import { at } from '../core/address.ts';
import { oneOf } from '../core/parse.ts';
import { ALPHABET } from '../core/text.ts';
import type { CipherContent, CodeSymbol } from './content.ts';
import { type AnswerBanks, type SheetMachine, answerMachine, compare } from './answer.ts';

/** '' as long as the symbol is not known. */
export type CipherBanks = { letter: { at: CodeSymbol; value: string } };

export function cipherMachine({ view, answer, steps }: CipherContent): SheetMachine<CipherBanks> {
  const isShown = (symbol: CodeSymbol): boolean => view.shown.includes(symbol);
  const solution = (symbol: CodeSymbol): string => at(answer, symbol);
  const banks: AnswerBanks<CipherBanks> = {
    letter: {
      blank: answer.map((letter, symbol) => (view.shown.some((shown) => shown === symbol) ? letter : '')),
      isOpen: (symbol) => !isShown(symbol),
      parse: oneOf(['', ...ALPHABET]),
      solution,
      judge: compare('', solution),
    },
  };
  return answerMachine(
    banks,
    steps.map(({ at: symbol, value, text }) => ({
      text,
      place: { bank: 'letter', at: symbol },
      program: [{ bank: 'letter', at: symbol, value }],
    })),
    ({ at: symbol }, { letter }) => `${at(view.names, symbol)} is not ${at(letter, symbol)}.`,
  );
}
