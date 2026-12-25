// Squares with two possible answers: shaded or not, bulb or not, 0 or 1.
import { type Cell, type Table, at } from '../core/address.ts';
import { SIDES, createGrid } from '../core/grid.ts';
import { oneOf } from '../core/parse.ts';
import { NO, YES } from '../logic/options.ts';
import type { Mark, MarksContent } from './content.ts';
import { type AnswerBanks, type SheetMachine, answerMachine } from './answer.ts';

export const EMPTY = 0;
export type MarkValue = typeof EMPTY | Mark;
export type MarkBanks = { mark: { at: Cell; value: MarkValue } };

/** What a press turns a mark into. Shading takes one press, because that is what you do most. */
export function nextMark(value: MarkValue, isBinary: boolean): MarkValue {
  const order = isBinary ? ([EMPTY, NO, YES] as const) : ([EMPTY, YES, NO] as const);
  return at(order, (order.indexOf(value) + 1) % order.length);
}
/** The second mouse button is a short cut for "certainly not". */
export const crossOff = (value: MarkValue): MarkValue => (value === NO ? EMPTY : NO);

export const isOpenMark = ({ view, answer }: MarksContent, cell: Cell): boolean =>
  answer[cell] !== null && (view.given?.[cell] ?? null) === null;

export function marksMachine(content: MarksContent): SheetMachine<MarkBanks> {
  const { view, answer, steps } = content;
  const { name } = createGrid(view.width, view.height);
  const isBinary = view.mark === 'binary';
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
        // An empty square is fine where nothing belongs. In a 0/1 puzzle every square has to be filled in.
        return solution(cell) === NO && !isBinary ? 'right' : 'missing';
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

/** The squares that bulbs shine on: along the row and column until a wall is in the way. */
export function litSquares({ view }: MarksContent, marks: Table<Cell, MarkValue>): ReadonlySet<Cell> {
  const grid = createGrid(view.width, view.height);
  const isWall = (cell: Cell): boolean => view.blocks?.[cell] !== undefined;
  const beam = (bulb: Cell): Cell[] =>
    SIDES.flatMap((direction) => {
      const ray = grid.ray(bulb, direction);
      const stop = ray.findIndex(isWall);
      return stop < 0 ? ray : ray.slice(0, stop);
    });
  return new Set(grid.cells.filter((cell) => marks[cell] === YES).flatMap((bulb) => [bulb, ...beam(bulb)]));
}
