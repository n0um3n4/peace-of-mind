// Squares with two possible answers: shaded or not, a mine or not.
import { type Cell, at } from '../core/address.ts';
import { createGrid } from '../core/grid.ts';
import { oneOf } from '../core/parse.ts';
import { NO, YES } from '../logic/options.ts';
import type { Mark, MarksContent } from './content.ts';
import { type AnswerBanks, type SheetMachine, answerMachine } from './answer.ts';

export const EMPTY = 0;
export type MarkValue = typeof EMPTY | Mark;
export type MarkBanks = { mark: { at: Cell; value: MarkValue } };

/** What a press turns a mark into. Shading takes one press, because that is what you do most. */
export function nextMark(value: MarkValue): MarkValue {
  const order = [EMPTY, YES, NO] as const;
  return at(order, (order.indexOf(value) + 1) % order.length);
}
/** The second mouse button is a short cut for "certainly not". */
export const crossOff = (value: MarkValue): MarkValue => (value === NO ? EMPTY : NO);

export const isOpenMark = ({ view, answer }: MarksContent, cell: Cell): boolean =>
  answer[cell] !== null && (view.given?.[cell] ?? null) === null;

export function marksMachine(content: MarksContent): SheetMachine<MarkBanks> {
  const { view, answer, steps } = content;
  const { name } = createGrid(view.width, view.height);
  const solution = (cell: Cell): MarkValue => answer[cell] ?? EMPTY;
  const banks: AnswerBanks<MarkBanks> = {
    mark: {
      blank: answer.map(() => EMPTY),
      isOpen: (cell) => isOpenMark(content, cell),
      parse: oneOf([EMPTY, NO, YES]),
      solution,
      judge(cell, value) {
        if (value === solution(cell)) return 'right';
        if (value !== EMPTY) return 'wrong';
        // An empty square is fine where nothing belongs.
        return solution(cell) === NO ? 'right' : 'missing';
      },
    },
  };
  return answerMachine(
    banks,
    steps.map(({ at: cell, value, text }) => ({
      text,
      place: { bank: 'mark', at: cell },
      program: [{ bank: 'mark', at: cell, value: value === YES ? YES : NO }],
    })),
    ({ at: cell }) => `${name(cell)} is not right yet.`,
  );
}
