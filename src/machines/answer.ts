// The goal of puzzles with exactly one answer, for sheets.
//
// Everything follows from comparing what is written in a place with what belongs there: whether the puzzle is
// solved, where the mistakes are, and what is still missing. The hints are the solver's own steps, in the order
// in which it worked the puzzle out.
import type { Address } from '../core/address.ts';
import type { Goal, Machine } from './machine.ts';
import {
  type Bank,
  type Banks,
  type Place,
  type Put,
  type Sheet,
  entriesOf,
  isSame,
  sheetMoves,
} from './sheet.ts';

/** How what is written compares to the answer. `missing` means not there yet, but nothing contradicts it. */
export type Judgement = 'right' | 'missing' | 'wrong';

export interface AnswerBank<A extends Address, V> extends Bank<A, V> {
  /** What belongs here. */
  readonly solution: (at: A) => V;
  readonly judge: (at: A, value: V) => Judgement;
}
export type AnswerBanks<B extends Banks> = {
  readonly [Name in keyof B]: AnswerBank<B[Name]['at'], B[Name]['value']>;
};

/** Something the solver worked out, and what to write down because of it. */
export interface GuidedStep<B extends Banks> {
  readonly text: string;
  readonly place: Place<B>;
  readonly program: readonly Put<B>[];
}

/** For places that take a value or nothing: empty is missing, anything but the answer is wrong. */
export const compare =
  <A extends Address, V>(empty: V, solution: (at: A) => V) =>
  (at: A, value: V): Judgement =>
    isSame(value, solution(at)) ? 'right' : isSame(value, empty) ? 'missing' : 'wrong';

function answerGoal<B extends Banks>(
  banks: AnswerBanks<B>,
  steps: readonly GuidedStep<B>[],
  /** Words for a mistake: "R1C2 is not right yet." */
  sayWrong: (place: Place<B>, sheet: Sheet<B>) => string,
): Goal<Sheet<B>, Put<B>, Place<B>> {
  const judge = <Name extends keyof B>({ bank, at, value }: Put<B, Name>): Judgement =>
    banks[bank].isOpen?.(at) === false ? 'right' : banks[bank].judge(at, value);
  const solve = <Name extends keyof B>({ bank, at }: Place<B, Name>): Put<B> => ({
    bank,
    at,
    value: banks[bank].solution(at),
  });
  const isDone = (sheet: Sheet<B>, program: readonly Put<B>[]): boolean =>
    program.every(({ bank, at, value }) => isSame(sheet[bank][at], value));

  const mistakes = (sheet: Sheet<B>): Put<B>[] =>
    entriesOf<B>(sheet).filter((entry) => judge(entry) === 'wrong');
  return {
    isSolved: (sheet) => entriesOf<B>(sheet).every((entry) => judge(entry) === 'right'),
    mistakes,
    finish: (sheet) =>
      entriesOf<B>(sheet)
        .filter((entry) => judge(entry) !== 'right')
        .map(solve),
    hint(sheet) {
      const [mistake] = mistakes(sheet);
      if (mistake) {
        const text = `${sayWrong(mistake, sheet)} Clear it first, because later steps build on it.`;
        return { text, program: [], place: mistake, isMistake: true };
      }
      return steps.find((step) => !isDone(sheet, step.program)) ?? null;
    },
  };
}

export type SheetMachine<B extends Banks> = Machine<Sheet<B>, Put<B>, Place<B>>;

/** Both halves together: a sheet to write on, and one answer that belongs on it. */
export const answerMachine = <B extends Banks>(
  banks: AnswerBanks<B>,
  steps: readonly GuidedStep<B>[],
  sayWrong: (place: Place<B>, sheet: Sheet<B>) => string,
  isLegal?: (sheet: Sheet<B>) => boolean,
): SheetMachine<B> => ({ ...sheetMoves(banks, isLegal), ...answerGoal(banks, steps, sayWrong) });
