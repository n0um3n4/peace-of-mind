// A table of possibilities, one row per person or category, with the clues beside it.
import { type Address, at, range } from '../core/address.ts';
import { nullOr, trueOrFalse, wholeNumber } from '../core/parse.ts';
import { type Bits, bitOf, upTo } from '../logic/options.ts';
import type { Slot, TableContent } from './content.ts';
import { type AnswerBanks, type SheetMachine, answerMachine, compare } from './answer.ts';
import type { Put, Sheet } from './sheet.ts';

export type Clue = Address<'clue'>;
export type TableBanks = {
  /** The number of the choice made for a field. */
  choice: { at: Slot; value: number | null };
  /** Choices that were ruled out, one bit each. */
  out: { at: Slot; value: Bits };
  /** Clues that were crossed off. */
  used: { at: Clue; value: boolean };
};
type Program = readonly Put<TableBanks>[];

export type ChipLook = 'chosen' | 'out' | 'possible';
const bitFor = (choice: number): Bits => bitOf(choice + 1);

/** How one choice stands. Some are out because of what was chosen elsewhere, without anybody saying so. */
export function chipLook(
  { view }: TableContent,
  sheet: Sheet<TableBanks>,
  slot: Slot,
  choice: number,
): ChipLook {
  const chosen = at(sheet.choice, slot);
  if (chosen === choice) return 'chosen';
  if (chosen !== null || (at(sheet.out, slot) & bitFor(choice)) !== 0) return 'out';
  const width = view.columns.length;
  const first = slot - (slot % width);
  // In a zebra puzzle every value is used once per row, so choosing it rules it out everywhere else.
  const isTaken = range(width).some((column) => sheet.choice[first + column] === choice);
  return view.once && isTaken ? 'out' : 'possible';
}

/** Press once to choose, again to rule out, once more to clear. */
export function pressChip(sheet: Sheet<TableBanks>, slot: Slot, choice: number): Program {
  const out = at(sheet.out, slot);
  if (sheet.choice[slot] === choice) return ruleOut(sheet, slot, choice);
  if ((out & bitFor(choice)) !== 0) return [{ bank: 'out', at: slot, value: out & ~bitFor(choice) }];
  return [{ bank: 'choice', at: slot, value: choice }];
}
/** The second mouse button is a short cut for ruling out, and back. */
export function ruleOut(sheet: Sheet<TableBanks>, slot: Slot, choice: number): Program {
  const flipped: Put<TableBanks> = { bank: 'out', at: slot, value: at(sheet.out, slot) ^ bitFor(choice) };
  return sheet.choice[slot] === choice ? [{ bank: 'choice', at: slot, value: null }, flipped] : [flipped];
}

export function tableMachine({ view, answer, steps }: TableContent): SheetMachine<TableBanks> {
  const width = view.columns.length;
  const most = Math.max(...view.rows.map(({ choices }) => choices.length));
  const rowOf = (slot: Slot) => at(view.rows, Math.floor(slot / width));
  const solution = (slot: Slot): number | null => at(answer, slot);
  const banks: AnswerBanks<TableBanks> = {
    choice: {
      blank: answer.map(() => null),
      parse: nullOr(wholeNumber(0, most - 1)),
      solution,
      judge: compare(null, solution),
    },
    out: {
      blank: answer.map(() => 0),
      parse: wholeNumber(0, upTo(most)),
      solution: () => 0,
      judge: (slot, value) => ((value & bitFor(at(answer, slot))) === 0 ? 'right' : 'wrong'),
    },
    used: {
      blank: view.clues.map(() => false),
      parse: trueOrFalse,
      solution: () => false,
      judge: () => 'right',
    },
  };
  return answerMachine(
    banks,
    steps.map(({ at: slot, value, text }) => ({
      text,
      place: { bank: 'choice', at: slot },
      program: [{ bank: 'choice', at: slot, value }],
    })),
    (place) => {
      if (place.bank === 'used') return 'This clue is still needed.';
      const column = width > 1 ? `, ${at(view.columns, place.at % width)}` : '';
      return `${rowOf(place.at).label}${column} is not right yet.`;
    },
    // Nothing is chosen and ruled out at the same time.
    ({ choice, out }) =>
      choice.every((chosen, slot) => chosen === null || ((out[slot] ?? 0) & bitFor(chosen)) === 0),
  );
}
