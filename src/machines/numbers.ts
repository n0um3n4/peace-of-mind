// Squares that take a number. Small numbers can also be penciled in as notes.
import { type Cell, at } from '../core/address.ts';
import { createGrid } from '../core/grid.ts';
import { nullOr, wholeNumber } from '../core/parse.ts';
import { type Bits, bitOf, upTo } from '../logic/options.ts';
import type { NumbersContent } from './content.ts';
import { type AnswerBanks, type SheetMachine, answerMachine, compare } from './answer.ts';
import type { Put, Sheet } from './sheet.ts';

export type NumberBanks = {
  number: { at: Cell; value: number | null };
  /** Penciled numbers, one bit each. */
  note: { at: Cell; value: Bits };
};
type Program = readonly Put<NumberBanks>[];

/** A square holds a number or notes, never both. */
export const writeNumber = (cell: Cell, value: number | null): Program => [
  { bank: 'number', at: cell, value },
  { bank: 'note', at: cell, value: 0 },
];
const writeNotes = (cell: Cell, value: Bits): Program => [
  { bank: 'number', at: cell, value: null },
  { bank: 'note', at: cell, value },
];

export const isOpenNumber = ({ view, answer }: NumbersContent, cell: Cell): boolean =>
  answer[cell] !== null && (view.given?.[cell] ?? null) === null;

/** Notes only make sense for one-digit numbers: there is no room for more. */
export const takesNotes = (max: number): boolean => max <= 9;

export interface Typing {
  readonly max: number;
  readonly isNote: boolean;
  /** The cursor has just arrived here, so a new number begins. */
  readonly isFresh: boolean;
}
/** What typing a digit means. The same digit again takes it away; two-digit numbers grow as you type. */
export function typeDigit(
  sheet: Sheet<NumberBanks>,
  cell: Cell,
  digit: number,
  { max, isNote, isFresh }: Typing,
): Program {
  const now = at(sheet.number, cell);
  if (!takesNotes(max)) {
    const longer = isFresh || now === null ? digit : now * 10 + digit;
    const value = longer <= max ? longer : digit;
    return writeNumber(cell, value >= 1 ? value : null);
  }
  if (digit < 1 || digit > max) return [];
  if (isNote) return writeNotes(cell, at(sheet.note, cell) ^ bitOf(digit));
  return writeNumber(cell, now === digit ? null : digit);
}
/** Takes away the last digit, or whatever else is in the square. */
export function eraseNumber(sheet: Sheet<NumberBanks>, cell: Cell, max: number): Program {
  const now = at(sheet.number, cell);
  return writeNumber(cell, now !== null && now >= 10 && !takesNotes(max) ? Math.floor(now / 10) : null);
}

export function numbersMachine(content: NumbersContent): SheetMachine<NumberBanks> {
  const { view, answer, steps } = content;
  const { name } = createGrid(view.width, view.height);
  const solution = (cell: Cell): number | null => at(answer, cell);
  const isOpen = (cell: Cell): boolean => isOpenNumber(content, cell);
  const banks: AnswerBanks<NumberBanks> = {
    number: {
      blank: answer.map(() => null),
      isOpen,
      parse: nullOr(wholeNumber(1, view.max)),
      solution,
      judge: compare(null, solution),
    },
    note: {
      blank: answer.map(() => 0),
      isOpen,
      parse: wholeNumber(0, takesNotes(view.max) ? upTo(view.max) : 0),
      solution: () => 0,
      judge: () => 'right',
    },
  };
  return answerMachine(
    banks,
    steps.map(({ at: cell, value, text }) => ({
      text,
      place: { bank: 'number', at: cell },
      program: writeNumber(cell, value),
    })),
    ({ at: cell }) => `${name(cell)} is not right yet.`,
    ({ number, note }) => number.every((value, cell) => value === null || note[cell] === 0),
  );
}
